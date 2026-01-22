import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import AIGradingAssistant from "@/components/ai/AIGradingAssistant";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, CheckCircle, XCircle, Clock, User, FileText, Award } from "lucide-react";
import { format } from "date-fns";

const TeacherExamSubmissions = () => {
  const { examId } = useParams<{ examId: string }>();
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [gradingSubmission, setGradingSubmission] = useState<any>(null);
  const [gradeData, setGradeData] = useState({
    score: 0,
    feedback: "",
  });

  // Fetch exam details
  const { data: exam } = useQuery({
    queryKey: ["exam", examId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exams")
        .select("*, courses(title)")
        .eq("id", examId)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!examId,
  });

  // Fetch questions
  const { data: questions = [] } = useQuery({
    queryKey: ["exam-questions", examId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exam_questions")
        .select("*")
        .eq("exam_id", examId)
        .order("question_order", { ascending: true });
      if (error) throw error;
      return data;
    },
    enabled: !!examId,
  });

  // Fetch submissions
  const { data: submissions = [], isLoading } = useQuery({
    queryKey: ["exam-submissions", examId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exam_submissions")
        .select(`
          *,
          profiles:student_id (full_name, email, roll_number)
        `)
        .eq("exam_id", examId)
        .order("submitted_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!examId,
  });

  // Send exam result email
  const sendExamResultEmail = async (submission: any, score: number, feedback: string, passed: boolean, percentage: number) => {
    try {
      const grade = percentage >= 90 ? 'A+' : 
                   percentage >= 80 ? 'A' : 
                   percentage >= 70 ? 'B+' : 
                   percentage >= 60 ? 'B' : 
                   percentage >= 50 ? 'C' : 
                   percentage >= 40 ? 'D' : 'F';

      await supabase.functions.invoke('send-exam-result-email', {
        body: {
          studentName: submission.profiles?.full_name,
          studentEmail: submission.profiles?.email,
          examTitle: exam?.title,
          courseName: exam?.courses?.title,
          score,
          totalMarks: exam?.total_marks,
          percentage,
          passed,
          grade,
          feedback,
        },
      });
    } catch (error) {
      console.error('Failed to send exam result email:', error);
    }
  };

  // Check course completion for auto-certificate
  const checkCourseCompletion = async (studentId: string, courseId: string) => {
    try {
      await supabase.functions.invoke('check-course-completion', {
        body: { studentId, courseId }
      });
    } catch (error) {
      console.error("Error checking completion:", error);
    }
  };

  // Grade submission mutation
  const gradeSubmission = useMutation({
    mutationFn: async (data: { id: string; score: number; feedback: string; submission: any }) => {
      const percentage = (data.score / (exam?.total_marks || 100)) * 100;
      const passed = data.score >= (exam?.passing_marks || 40);
      
      const { error } = await supabase.from("exam_submissions").update({
        score: data.score,
        total_marks: exam?.total_marks,
        percentage,
        passed,
        feedback: data.feedback,
        status: "graded",
        graded_at: new Date().toISOString(),
        graded_by: profile?.id,
      }).eq("id", data.id);
      if (error) throw error;

      // Send email notification
      await sendExamResultEmail(data.submission, data.score, data.feedback, passed, percentage);
      
      // Check for auto-certificate if passed
      if (passed && exam?.course_id) {
        await checkCourseCompletion(data.submission.student_id, exam.course_id);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["exam-submissions"] });
      setGradingSubmission(null);
      setGradeData({ score: 0, feedback: "" });
      toast({ title: "Submission graded and email sent!" });
    },
    onError: (error: any) => {
      toast({ title: "Error grading submission", description: error.message, variant: "destructive" });
    },
  });

  const handleGrade = (submission: any) => {
    setGradingSubmission(submission);
    
    // Auto-calculate score based on correct answers
    const answers = submission.answers as Record<string, string> || {};
    let autoScore = 0;
    questions.forEach((question: any) => {
      if (answers[question.id] === question.correct_answer) {
        autoScore += question.marks;
      }
    });
    
    setGradeData({
      score: submission.score || autoScore,
      feedback: submission.feedback || "",
    });
  };

  const calculateAutoScore = () => {
    if (!gradingSubmission) return 0;
    const answers = gradingSubmission.answers as Record<string, string> || {};
    let autoScore = 0;
    questions.forEach((question: any) => {
      if (answers[question.id] === question.correct_answer) {
        autoScore += question.marks;
      }
    });
    return autoScore;
  };

  const handleGradeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (gradingSubmission) {
      gradeSubmission.mutate({
        id: gradingSubmission.id,
        score: gradeData.score,
        feedback: gradeData.feedback,
        submission: gradingSubmission,
      });
    }
  };

  const getStatusBadge = (status: string, passed?: boolean) => {
    switch (status) {
      case "graded":
        return passed ? (
          <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
            <CheckCircle className="w-3 h-3 mr-1" /> Passed
          </Badge>
        ) : (
          <Badge className="bg-red-500/10 text-red-500 border-red-500/20">
            <XCircle className="w-3 h-3 mr-1" /> Failed
          </Badge>
        );
      case "submitted":
        return (
          <Badge className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20">
            <Clock className="w-3 h-3 mr-1" /> Pending
          </Badge>
        );
      case "in_progress":
        return (
          <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20">
            <Clock className="w-3 h-3 mr-1" /> In Progress
          </Badge>
        );
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const stats = {
    total: submissions.length,
    graded: submissions.filter((s: any) => s.status === "graded").length,
    pending: submissions.filter((s: any) => s.status === "submitted").length,
    passed: submissions.filter((s: any) => s.passed).length,
  };

  return (
    <DashboardLayout role="teacher" userName={profile?.full_name || "Teacher"} userSubtitle="Teacher">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/teacher/exams">
              <ArrowLeft className="w-5 h-5" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-foreground">{exam?.title} - Submissions</h1>
            <p className="text-muted-foreground">{exam?.courses?.title}</p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <FileText className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.total}</p>
                  <p className="text-xs text-muted-foreground">Total</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-yellow-500/10">
                  <Clock className="w-5 h-5 text-yellow-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.pending}</p>
                  <p className="text-xs text-muted-foreground">Pending</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-green-500/10">
                  <CheckCircle className="w-5 h-5 text-green-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.graded}</p>
                  <p className="text-xs text-muted-foreground">Graded</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-blue-500/10">
                  <Award className="w-5 h-5 text-blue-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.passed}</p>
                  <p className="text-xs text-muted-foreground">Passed</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Submissions List */}
        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : submissions.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FileText className="w-12 h-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Submissions Yet</h3>
              <p className="text-muted-foreground text-center">
                Students haven't submitted any answers for this exam yet
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {submissions.map((submission: any) => (
              <Card key={submission.id} className="hover:shadow-md transition-shadow">
                <CardContent className="pt-6">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                        <User className="w-6 h-6 text-primary" />
                      </div>
                      <div>
                        <h3 className="font-semibold">{submission.profiles?.full_name}</h3>
                        <p className="text-sm text-muted-foreground">
                          {submission.profiles?.roll_number || submission.profiles?.email}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Submitted: {submission.submitted_at ? format(new Date(submission.submitted_at), "PPp") : "Not submitted"}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        {submission.status === "graded" ? (
                          <>
                            <p className="text-2xl font-bold">
                              {submission.score}/{submission.total_marks}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {submission.percentage?.toFixed(1)}%
                            </p>
                          </>
                        ) : (
                          <p className="text-sm text-muted-foreground">Not graded</p>
                        )}
                      </div>
                      {getStatusBadge(submission.status, submission.passed)}
                      <Button
                        variant={submission.status === "graded" ? "outline" : "default"}
                        onClick={() => handleGrade(submission)}
                      >
                        {submission.status === "graded" ? "Edit Grade" : "Grade"}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Grading Dialog */}
        <Dialog open={!!gradingSubmission} onOpenChange={(open) => !open && setGradingSubmission(null)}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Grade Submission</DialogTitle>
              <DialogDescription>
                {gradingSubmission?.profiles?.full_name} - {gradingSubmission?.profiles?.roll_number}
              </DialogDescription>
            </DialogHeader>

            {/* Student Answers */}
            <div className="space-y-4 my-4">
              <h4 className="font-semibold">Student Answers</h4>
              {questions.map((question: any, index: number) => {
                const answers = gradingSubmission?.answers as Record<string, string> || {};
                const studentAnswer = answers[question.id];
                const isCorrect = studentAnswer === question.correct_answer;
                
                return (
                  <Card key={question.id} className={isCorrect ? "border-green-500/30" : "border-red-500/30"}>
                    <CardContent className="pt-4">
                      <div className="flex items-start gap-3">
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                          isCorrect ? "bg-green-500/10 text-green-500" : "bg-red-500/10 text-red-500"
                        }`}>
                          {index + 1}
                        </div>
                        <div className="flex-1">
                          <p className="font-medium mb-2">{question.question_text}</p>
                          <div className="flex gap-4 text-sm">
                            <div>
                              <span className="text-muted-foreground">Student: </span>
                              <span className={isCorrect ? "text-green-500 font-medium" : "text-red-500 font-medium"}>
                                {studentAnswer || "No answer"}
                              </span>
                            </div>
                            {!isCorrect && (
                              <div>
                                <span className="text-muted-foreground">Correct: </span>
                                <span className="text-green-500 font-medium">{question.correct_answer}</span>
                              </div>
                            )}
                          </div>
                        </div>
                        <Badge variant="outline">{question.marks} marks</Badge>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {/* Grading Form */}
            <form onSubmit={handleGradeSubmit} className="space-y-4 border-t pt-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="score">Score *</Label>
                  <div className="flex gap-2">
                    <Input
                      id="score"
                      type="number"
                      min={0}
                      max={exam?.total_marks}
                      value={gradeData.score}
                      onChange={(e) => setGradeData({ ...gradeData, score: parseInt(e.target.value) || 0 })}
                      required
                    />
                    <Button 
                      type="button" 
                      variant="outline" 
                      size="sm"
                      onClick={() => setGradeData({ ...gradeData, score: calculateAutoScore() })}
                      title="Auto-calculate based on correct answers"
                    >
                      Auto
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Out of {exam?.total_marks} marks (Pass: {exam?.passing_marks})
                  </p>
                </div>
                <div className="flex items-center justify-center">
                  <div className="text-center">
                    <p className="text-3xl font-bold">
                      {((gradeData.score / (exam?.total_marks || 100)) * 100).toFixed(1)}%
                    </p>
                    <p className={`text-sm font-medium ${
                      gradeData.score >= (exam?.passing_marks || 40) ? "text-green-500" : "text-red-500"
                    }`}>
                      {gradeData.score >= (exam?.passing_marks || 40) ? "PASS" : "FAIL"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-center">
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <p className="text-xs text-muted-foreground mb-1">Auto-calculated Score</p>
                    <p className="text-xl font-bold text-primary">{calculateAutoScore()}/{exam?.total_marks}</p>
                    <p className="text-xs text-muted-foreground">Based on correct answers</p>
                  </div>
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="feedback">Feedback</Label>
                <Textarea
                  id="feedback"
                  value={gradeData.feedback}
                  onChange={(e) => setGradeData({ ...gradeData, feedback: e.target.value })}
                  placeholder="Add feedback for the student..."
                  rows={3}
                />
              </div>

              {/* AI Grading Assistant */}
              <AIGradingAssistant
                questions={questions}
                studentAnswers={gradingSubmission?.answers as Record<string, string> || {}}
                examTitle={exam?.title || ""}
                totalMarks={exam?.total_marks || 100}
                onUseFeedback={(feedback) => setGradeData({ ...gradeData, feedback })}
              />

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setGradingSubmission(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={gradeSubmission.isPending}>
                  Save Grade
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
};

export default TeacherExamSubmissions;