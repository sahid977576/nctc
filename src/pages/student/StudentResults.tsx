import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { CheckCircle, XCircle, Clock, Trophy, TrendingUp, FileText, MessageSquare, Target, Medal, Download } from "lucide-react";
import { format } from "date-fns";
import { generateMarksheetPDF } from "@/lib/generateMarksheetPDF";
import { useToast } from "@/hooks/use-toast";
import { AIExamTutor } from "@/components/ai/AIExamTutor";

const StudentResults = () => {
  const { profile } = useAuth();
  const { toast } = useToast();

  // Fetch all exam submissions with results
  const { data: results = [], isLoading } = useQuery({
    queryKey: ["student-results", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return [];
      const { data, error } = await supabase
        .from("exam_submissions")
        .select(`
          *,
          exams (
            title,
            total_marks,
            passing_marks,
            duration_minutes,
            courses (title)
          )
        `)
        .eq("student_id", profile.id)
        .in("status", ["submitted", "graded"])
        .order("submitted_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!profile?.id,
  });

  const gradedResults = results.filter((r: any) => r.status === "graded");
  const pendingResults = results.filter((r: any) => r.status === "submitted");
  const passedCount = gradedResults.filter((r: any) => r.passed).length;
  const averageScore = gradedResults.length > 0
    ? gradedResults.reduce((acc: number, r: any) => acc + (r.percentage || 0), 0) / gradedResults.length
    : 0;
  const highestScore = gradedResults.length > 0
    ? Math.max(...gradedResults.map((r: any) => r.percentage || 0))
    : 0;

  const getGrade = (percentage: number) => {
    if (percentage >= 90) return { grade: "A+", color: "text-green-500", bg: "bg-green-500/10" };
    if (percentage >= 80) return { grade: "A", color: "text-green-500", bg: "bg-green-500/10" };
    if (percentage >= 70) return { grade: "B+", color: "text-blue-500", bg: "bg-blue-500/10" };
    if (percentage >= 60) return { grade: "B", color: "text-blue-500", bg: "bg-blue-500/10" };
    if (percentage >= 50) return { grade: "C", color: "text-yellow-500", bg: "bg-yellow-500/10" };
    if (percentage >= 40) return { grade: "D", color: "text-orange-500", bg: "bg-orange-500/10" };
    return { grade: "F", color: "text-red-500", bg: "bg-red-500/10" };
  };

  const handleDownloadMarksheet = async (result: any) => {
    if (!result.percentage) {
      toast({ title: "Cannot download", description: "This exam hasn't been graded yet", variant: "destructive" });
      return;
    }
    
    const gradeInfo = getGrade(result.percentage);
    
    await generateMarksheetPDF({
      studentName: profile?.full_name || "Student",
      rollNumber: profile?.roll_number,
      registrationNumber: (profile as any)?.registration_number,
      courseName: result.exams?.courses?.title || "Course",
      examTitle: result.exams?.title || "Exam",
      score: result.score || 0,
      totalMarks: result.total_marks || result.exams?.total_marks || 100,
      percentage: result.percentage,
      passed: result.passed,
      grade: gradeInfo.grade,
      submittedAt: result.submitted_at,
      gradedAt: result.graded_at,
      feedback: result.feedback,
      marksheetNumber: result.marksheet_number,
    });
    
    toast({ title: "Marksheet downloaded!" });
  };

  return (
    <DashboardLayout role="student" userName={profile?.full_name || "Student"} userSubtitle={profile?.roll_number || ""}>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-foreground">Exam Results</h1>
          <p className="text-muted-foreground">View your exam scores and feedback</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="bg-gradient-to-br from-purple-500/10 to-purple-600/5 border-purple-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-purple-500/20 flex items-center justify-center">
                  <Target className="w-6 h-6 text-purple-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{averageScore.toFixed(1)}%</p>
                  <p className="text-sm text-muted-foreground">Average Score</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-500/10 to-green-600/5 border-green-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-green-500/20 flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-green-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{highestScore.toFixed(1)}%</p>
                  <p className="text-sm text-muted-foreground">Highest Score</p>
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
                  <p className="text-2xl font-bold">{passedCount}/{gradedResults.length}</p>
                  <p className="text-sm text-muted-foreground">Passed</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-yellow-500/10 to-yellow-600/5 border-yellow-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-yellow-500/20 flex items-center justify-center">
                  <Clock className="w-6 h-6 text-yellow-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{pendingResults.length}</p>
                  <p className="text-sm text-muted-foreground">Pending Review</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Results List */}
        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : results.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FileText className="w-12 h-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Results Yet</h3>
              <p className="text-muted-foreground text-center">
                Complete exams to see your results here
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {results.map((result: any) => {
              const gradeInfo = result.percentage ? getGrade(result.percentage) : null;
              const isGraded = result.status === "graded";
              
              return (
                <Card key={result.id} className="overflow-hidden">
                  <div className={`h-1 ${result.passed ? "bg-green-500" : result.status === "submitted" ? "bg-yellow-500" : "bg-red-500"}`} />
                  <CardContent className="pt-6">
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="text-lg font-semibold">{result.exams?.title}</h3>
                          {isGraded ? (
                            result.passed ? (
                              <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
                                <CheckCircle className="w-3 h-3 mr-1" /> Passed
                              </Badge>
                            ) : (
                              <Badge className="bg-red-500/10 text-red-500 border-red-500/20">
                                <XCircle className="w-3 h-3 mr-1" /> Failed
                              </Badge>
                            )
                          ) : (
                            <Badge className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20">
                              <Clock className="w-3 h-3 mr-1" /> Pending Review
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground mb-3">{result.exams?.courses?.title}</p>
                        
                        {isGraded && (
                          <>
                            <div className="mb-4">
                              <div className="flex items-center justify-between text-sm mb-1">
                                <span>Score Progress</span>
                                <span className="font-medium">{result.score}/{result.total_marks}</span>
                              </div>
                              <Progress 
                                value={result.percentage || 0} 
                                className={`h-2 ${result.passed ? "[&>div]:bg-green-500" : "[&>div]:bg-red-500"}`}
                              />
                            </div>

                            {result.feedback && (
                              <div className="p-4 rounded-lg bg-muted/50 border">
                                <div className="flex items-start gap-2">
                                  <MessageSquare className="w-4 h-4 text-muted-foreground mt-0.5" />
                                  <div>
                                    <p className="text-sm font-medium mb-1">Teacher Feedback</p>
                                    <p className="text-sm text-muted-foreground">{result.feedback}</p>
                                  </div>
                                </div>
                              </div>
                            )}
                          </>
                        )}

                        <p className="text-xs text-muted-foreground mt-3">
                          Submitted: {result.submitted_at ? format(new Date(result.submitted_at), "PPp") : "N/A"}
                          {result.graded_at && ` • Graded: ${format(new Date(result.graded_at), "PPp")}`}
                        </p>
                      </div>
                      
                      {isGraded && gradeInfo && (
                        <div className="text-center lg:text-right">
                          <div className={`text-5xl font-bold ${gradeInfo.color}`}>
                            {gradeInfo.grade}
                          </div>
                          <div className="text-2xl font-semibold mt-1">
                            {result.percentage?.toFixed(1)}%
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {result.score} / {result.total_marks} marks
                          </p>
                          <Button 
                            size="sm" 
                            variant="outline" 
                            className="mt-3 gap-2"
                            onClick={() => handleDownloadMarksheet(result)}
                          >
                            <Download className="w-4 h-4" />
                            Download Marksheet
                          </Button>
                          <div className="mt-2">
                            <AIExamTutor submissionId={result.id} />
                          </div>
                        </div>
                      )}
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

export default StudentResults;