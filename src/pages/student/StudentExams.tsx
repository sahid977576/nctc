import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { Clock, FileText, BookOpen, CheckCircle, Play, Target, Trophy, Calendar, AlertTriangle } from "lucide-react";

const StudentExams = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeExam, setActiveExam] = useState<any>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [submissionId, setSubmissionId] = useState<string | null>(null);
  const [hasShownWarning, setHasShownWarning] = useState<Record<number, boolean>>({});
  const autoSaveRef = useRef<NodeJS.Timeout | null>(null);
  const isSubmittingRef = useRef(false);

  // Fetch enrolled courses
  const { data: enrollments = [] } = useQuery({
    queryKey: ["student-enrollments", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return [];
      const { data, error } = await supabase
        .from("enrollments")
        .select("course_id")
        .eq("student_id", profile.id)
        .eq("status", "active");
      if (error) throw error;
      return data;
    },
    enabled: !!profile?.id,
  });

  // Fetch available exams
  const { data: exams = [], isLoading } = useQuery({
    queryKey: ["student-exams", profile?.id, enrollments],
    queryFn: async () => {
      if (!profile?.id || enrollments.length === 0) return [];
      const courseIds = enrollments.map((e: any) => e.course_id);
      
      const { data, error } = await supabase
        .from("exams")
        .select(`
          *,
          courses (title)
        `)
        .in("course_id", courseIds)
        .eq("status", "published")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!profile?.id && enrollments.length > 0,
  });

  // Check existing submissions
  const { data: mySubmissions = [] } = useQuery({
    queryKey: ["my-submissions", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return [];
      const { data, error } = await supabase
        .from("exam_submissions")
        .select("exam_id, status, score, total_marks")
        .eq("student_id", profile.id);
      if (error) throw error;
      return data;
    },
    enabled: !!profile?.id,
  });

  // Fetch questions for active exam
  const { data: questions = [] } = useQuery({
    queryKey: ["exam-questions-student", activeExam?.id],
    queryFn: async () => {
      if (!activeExam?.id) return [];
      const { data, error } = await supabase
        .from("exam_questions")
        .select("id, question_text, question_type, options, marks, question_order")
        .eq("exam_id", activeExam.id)
        .order("question_order", { ascending: true });
      if (error) throw error;
      return data;
    },
    enabled: !!activeExam?.id,
  });

  // Start exam mutation
  const startExam = useMutation({
    mutationFn: async (examId: string) => {
      // Check if submission already exists
      const { data: existing } = await supabase
        .from("exam_submissions")
        .select("id, answers")
        .eq("exam_id", examId)
        .eq("student_id", profile?.id)
        .eq("status", "in_progress")
        .single();

      if (existing) {
        return { ...existing, isExisting: true };
      }

      const { data, error } = await supabase
        .from("exam_submissions")
        .insert({
          exam_id: examId,
          student_id: profile?.id,
          status: "in_progress",
          started_at: new Date().toISOString(),
        })
        .select()
        .single();
      if (error) throw error;
      return { ...data, isExisting: false };
    },
    onSuccess: (data, examId) => {
      setSubmissionId(data.id);
      const exam = exams.find((e: any) => e.id === examId);
      setActiveExam(exam);
      setTimeLeft(exam.duration_minutes * 60);
      setCurrentQuestionIndex(0);
      if (data.isExisting && data.answers) {
        setAnswers(data.answers as Record<string, string>);
      } else {
        setAnswers({});
      }
      queryClient.invalidateQueries({ queryKey: ["my-submissions"] });
    },
    onError: (error: any) => {
      toast({ title: "Error starting exam", description: error.message, variant: "destructive" });
    },
  });

  // Submit exam mutation
  const submitExam = useMutation({
    mutationFn: async () => {
      if (!submissionId) throw new Error("No submission ID");
      
      const { error } = await supabase
        .from("exam_submissions")
        .update({
          answers,
          status: "submitted",
          submitted_at: new Date().toISOString(),
        })
        .eq("id", submissionId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Exam submitted successfully!", description: "Your answers have been recorded." });
      setActiveExam(null);
      setSubmissionId(null);
      setAnswers({});
      setTimeLeft(0);
      setHasShownWarning({});
      isSubmittingRef.current = false;
      queryClient.invalidateQueries({ queryKey: ["my-submissions"] });
      queryClient.invalidateQueries({ queryKey: ["student-exams"] });
    },
    onError: (error: any) => {
      toast({ title: "Error submitting exam", description: error.message, variant: "destructive" });
    },
  });

  // Auto-save answers every 30 seconds
  const autoSaveAnswers = useCallback(async () => {
    if (!submissionId || Object.keys(answers).length === 0) return;
    
    try {
      await supabase
        .from("exam_submissions")
        .update({ answers })
        .eq("id", submissionId);
    } catch (error) {
      console.error("Auto-save failed:", error);
    }
  }, [submissionId, answers]);

  // Timer effect with warnings and auto-submit
  useEffect(() => {
    if (!activeExam || timeLeft <= 0) return;
    
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        const newTime = prev - 1;
        
        // Show warning at 5 minutes
        if (newTime === 300 && !hasShownWarning[300]) {
          toast({
            title: "⚠️ 5 minutes remaining!",
            description: "Please review and submit your answers soon.",
            variant: "destructive",
          });
          setHasShownWarning(p => ({ ...p, 300: true }));
        }
        
        // Show warning at 1 minute
        if (newTime === 60 && !hasShownWarning[60]) {
          toast({
            title: "🚨 1 minute remaining!",
            description: "Your exam will be auto-submitted when time expires.",
            variant: "destructive",
          });
          setHasShownWarning(p => ({ ...p, 60: true }));
        }
        
        // Auto-submit when time expires
        if (newTime <= 0 && !isSubmittingRef.current) {
          isSubmittingRef.current = true;
          toast({
            title: "⏰ Time's up!",
            description: "Your exam is being auto-submitted...",
          });
          submitExam.mutate();
          return 0;
        }
        
        return newTime;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [activeExam, timeLeft, hasShownWarning]);

  // Auto-save effect
  useEffect(() => {
    if (!activeExam || !submissionId) return;
    
    // Save answers every 30 seconds
    autoSaveRef.current = setInterval(autoSaveAnswers, 30000);
    
    return () => {
      if (autoSaveRef.current) {
        clearInterval(autoSaveRef.current);
      }
    };
  }, [activeExam, submissionId, autoSaveAnswers]);

  // Save answers on visibility change (tab switch/close)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden" && submissionId) {
        autoSaveAnswers();
      }
    };
    
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (activeExam && submissionId) {
        autoSaveAnswers();
        e.preventDefault();
        e.returnValue = "You have an exam in progress. Are you sure you want to leave?";
        return e.returnValue;
      }
    };
    
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("beforeunload", handleBeforeUnload);
    
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [activeExam, submissionId, autoSaveAnswers]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const getSubmissionStatus = (examId: string) => {
    return mySubmissions.find((s: any) => s.exam_id === examId);
  };

  const handleAnswer = (questionId: string, answer: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: answer }));
  };

  const currentQuestion = questions[currentQuestionIndex];
  const progress = questions.length > 0 ? ((currentQuestionIndex + 1) / questions.length) * 100 : 0;
  const answeredCount = Object.keys(answers).length;

  // Stats
  const completedExams = mySubmissions.filter((s: any) => s.status === "submitted" || s.status === "graded");
  const averageScore = completedExams.length > 0 && completedExams.some((s: any) => s.score !== null)
    ? Math.round(completedExams.filter((s: any) => s.score !== null).reduce((sum: number, s: any) => sum + (s.score / s.total_marks) * 100, 0) / completedExams.filter((s: any) => s.score !== null).length)
    : 0;

  return (
    <DashboardLayout role="student" userName={profile?.full_name || "Student"} userSubtitle={profile?.roll_number || ""}>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground">My Exams</h1>
          <p className="text-sm text-muted-foreground">Take exams for your enrolled courses</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          <Card className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 border-blue-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-blue-500/20 flex items-center justify-center">
                  <Calendar className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{exams.length}</p>
                  <p className="text-sm text-muted-foreground">Available Exams</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-500/10 to-green-600/5 border-green-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-green-500/20 flex items-center justify-center">
                  <CheckCircle className="w-6 h-6 text-green-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{completedExams.length}</p>
                  <p className="text-sm text-muted-foreground">Completed</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-purple-500/10 to-purple-600/5 border-purple-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-purple-500/20 flex items-center justify-center">
                  <Target className="w-6 h-6 text-purple-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{averageScore}%</p>
                  <p className="text-sm text-muted-foreground">Average Score</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-orange-500/10 to-orange-600/5 border-orange-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-orange-500/20 flex items-center justify-center">
                  <Trophy className="w-6 h-6 text-orange-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">
                    {mySubmissions.filter((s: any) => s.status === "graded" && s.score >= 40).length}
                  </p>
                  <p className="text-sm text-muted-foreground">Passed</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Exam Taking Dialog */}
        <Dialog open={!!activeExam} onOpenChange={(open) => {
          if (!open && activeExam) {
            if (confirm("Are you sure you want to leave? Your progress will be saved.")) {
              setActiveExam(null);
              setSubmissionId(null);
            }
          }
        }}>
          <DialogContent className="max-w-4xl max-h-[95vh] overflow-hidden flex flex-col">
            <DialogHeader className="flex-shrink-0">
              <div className="flex items-center justify-between">
                <div>
                  <DialogTitle>{activeExam?.title}</DialogTitle>
                  <DialogDescription>{activeExam?.courses?.title}</DialogDescription>
                </div>
                <div className={`flex items-center gap-2 px-4 py-2 rounded-lg font-mono text-lg transition-all ${
                  timeLeft < 60 
                    ? "bg-red-500/20 text-red-500 animate-pulse border border-red-500/50" 
                    : timeLeft < 300 
                      ? "bg-orange-500/10 text-orange-500 border border-orange-500/30" 
                      : "bg-primary/10 text-primary"
                }`}>
                  {timeLeft < 60 ? <AlertTriangle className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                  {formatTime(timeLeft)}
                </div>
              </div>
              <Progress value={progress} className="mt-4" />
              <p className="text-sm text-muted-foreground">
                Question {currentQuestionIndex + 1} of {questions.length} • {answeredCount} answered
              </p>
            </DialogHeader>

            <div className="flex-1 overflow-y-auto py-4">
              {currentQuestion && (
                <Card>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <CardTitle className="text-lg">
                        Q{currentQuestionIndex + 1}. {currentQuestion.question_text}
                      </CardTitle>
                      <Badge variant="outline">{currentQuestion.marks} marks</Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {currentQuestion.question_type === "multiple_choice" && (
                      <RadioGroup
                        value={answers[currentQuestion.id] || ""}
                        onValueChange={(v) => handleAnswer(currentQuestion.id, v)}
                        className="space-y-3"
                      >
                        {(currentQuestion.options as string[] || []).map((option: string, idx: number) => (
                          <div
                            key={idx}
                            className={`flex items-center space-x-3 p-4 rounded-lg border transition-colors cursor-pointer ${
                              answers[currentQuestion.id] === option
                                ? "bg-primary/10 border-primary"
                                : "hover:bg-muted"
                            }`}
                            onClick={() => handleAnswer(currentQuestion.id, option)}
                          >
                            <RadioGroupItem value={option} id={`option-${idx}`} />
                            <Label htmlFor={`option-${idx}`} className="flex-1 cursor-pointer">
                              <span className="font-medium mr-2">{String.fromCharCode(65 + idx)}.</span>
                              {option}
                            </Label>
                          </div>
                        ))}
                      </RadioGroup>
                    )}

                    {currentQuestion.question_type === "true_false" && (
                      <RadioGroup
                        value={answers[currentQuestion.id] || ""}
                        onValueChange={(v) => handleAnswer(currentQuestion.id, v)}
                        className="space-y-3"
                      >
                        {["True", "False"].map((option) => (
                          <div
                            key={option}
                            className={`flex items-center space-x-3 p-4 rounded-lg border transition-colors cursor-pointer ${
                              answers[currentQuestion.id] === option
                                ? "bg-primary/10 border-primary"
                                : "hover:bg-muted"
                            }`}
                            onClick={() => handleAnswer(currentQuestion.id, option)}
                          >
                            <RadioGroupItem value={option} id={option} />
                            <Label htmlFor={option} className="flex-1 cursor-pointer">{option}</Label>
                          </div>
                        ))}
                      </RadioGroup>
                    )}

                    {currentQuestion.question_type === "short_answer" && (
                      <Input
                        value={answers[currentQuestion.id] || ""}
                        onChange={(e) => handleAnswer(currentQuestion.id, e.target.value)}
                        placeholder="Type your answer here..."
                        className="text-lg p-4"
                      />
                    )}
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Question Navigation */}
            <div className="flex-shrink-0 border-t pt-4 space-y-4">
              <div className="flex flex-wrap gap-2">
                {questions.map((q: any, idx: number) => (
                  <Button
                    key={q.id}
                    variant={currentQuestionIndex === idx ? "default" : answers[q.id] ? "secondary" : "outline"}
                    size="sm"
                    className="w-10 h-10"
                    onClick={() => setCurrentQuestionIndex(idx)}
                  >
                    {idx + 1}
                  </Button>
                ))}
              </div>
              <div className="flex justify-between">
                <Button
                  variant="outline"
                  onClick={() => setCurrentQuestionIndex((prev) => Math.max(0, prev - 1))}
                  disabled={currentQuestionIndex === 0}
                >
                  Previous
                </Button>
                <div className="flex gap-2">
                  {currentQuestionIndex === questions.length - 1 ? (
                    <Button
                      onClick={() => {
                        if (confirm(`Submit exam with ${answeredCount}/${questions.length} questions answered?`)) {
                          submitExam.mutate();
                        }
                      }}
                      disabled={submitExam.isPending}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Submit Exam
                    </Button>
                  ) : (
                    <Button onClick={() => setCurrentQuestionIndex((prev) => Math.min(questions.length - 1, prev + 1))}>
                      Next
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Exams List */}
        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : exams.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FileText className="w-12 h-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Exams Available</h3>
              <p className="text-muted-foreground text-center">
                There are no published exams for your enrolled courses yet
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {exams.map((exam: any) => {
              const submission = getSubmissionStatus(exam.id);
              const canTake = !submission || submission.status === "in_progress";
              const isCompleted = submission?.status === "submitted" || submission?.status === "graded";
              
              return (
                <Card key={exam.id} className="hover:shadow-md transition-shadow">
                  <CardContent className="pt-6">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="text-lg font-semibold">{exam.title}</h3>
                          {isCompleted && (
                            <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
                              <CheckCircle className="w-3 h-3 mr-1" /> Completed
                            </Badge>
                          )}
                          {submission?.status === "in_progress" && (
                            <Badge className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20">
                              In Progress
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground mb-2">
                          <BookOpen className="w-4 h-4 inline mr-1" />
                          {exam.courses?.title}
                        </p>
                        <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Clock className="w-4 h-4" />
                            {exam.duration_minutes} mins
                          </span>
                          <span>Total: {exam.total_marks} marks</span>
                          <span>Pass: {exam.passing_marks} marks</span>
                        </div>
                        {exam.description && (
                          <p className="text-sm text-muted-foreground mt-2">{exam.description}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-4">
                        {submission?.status === "graded" && submission.score !== null && (
                          <div className="text-right">
                            <p className="text-2xl font-bold">{submission.score}/{submission.total_marks}</p>
                            <p className="text-xs text-muted-foreground">Score</p>
                          </div>
                        )}
                        {canTake && !isCompleted && (
                          <Button
                            onClick={() => startExam.mutate(exam.id)}
                            disabled={startExam.isPending}
                            className="gap-2"
                          >
                            <Play className="w-4 h-4" />
                            {submission?.status === "in_progress" ? "Continue" : "Start Exam"}
                          </Button>
                        )}
                        {isCompleted && !submission?.score && (
                          <Badge variant="outline">Awaiting Results</Badge>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default StudentExams;