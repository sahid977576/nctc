import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { 
  Calendar, 
  Loader2, 
  CheckCircle2, 
  XCircle, 
  Trophy, 
  Clock,
  Sparkles,
  Brain
} from "lucide-react";
import { format } from "date-fns";

interface Question {
  id: number;
  type: "multiple_choice" | "true_false" | "short_answer";
  question: string;
  options?: string[];
  correctAnswer: string;
  points: number;
}

interface DailyAssignmentProps {
  studentId: string;
}

export const DailyAssignment = ({ studentId }: DailyAssignmentProps) => {
  const [assignment, setAssignment] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [result, setResult] = useState<any>(null);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const { toast } = useToast();

  useEffect(() => {
    fetchTodayAssignment();
  }, [studentId]);

  const fetchTodayAssignment = async () => {
    const today = new Date().toISOString().split("T")[0];
    const { data } = await supabase
      .from("daily_assignments")
      .select("*, lessons(title)")
      .eq("student_id", studentId)
      .eq("assignment_date", today)
      .single();

    if (data) {
      setAssignment(data);
      if (data.status === "completed" && data.answers) {
        const answersData = data.answers as Record<string, any>;
        setResult(answersData?.gradeResult);
        setAnswers(answersData?.studentAnswers || {});
      }
    }
  };

  const generateAssignment = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-daily-assignment", {
        body: { action: "generate", studentId },
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);

      if (data.assignment) {
        setAssignment(data.assignment);
        toast({ title: "Daily Assignment Ready!", description: `Topic: ${data.lessonTitle}` });
      } else if (data.assignmentId) {
        fetchTodayAssignment();
      }
    } catch (error: any) {
      toast({ title: "Generation failed", description: error.message, variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const submitAssignment = async () => {
    if (!assignment) return;
    
    setIsSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-daily-assignment", {
        body: { action: "grade", assignmentId: assignment.id, answers },
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);

      setResult(data);
      setAssignment({ ...assignment, status: "completed", ai_score: data.totalScore });
      toast({
        title: data.totalScore >= 60 ? "Great job! 🎉" : "Keep practicing! 💪",
        description: `You scored ${data.totalScore}%`,
      });
    } catch (error: any) {
      toast({ title: "Submission failed", description: error.message, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAnswer = (questionId: number, answer: string) => {
    setAnswers(prev => ({ ...prev, [questionId]: answer }));
  };

  // Loading skeleton while generating
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3 mb-4">
            <Skeleton className="w-12 h-12 rounded-full" />
            <div className="space-y-2 flex-1">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-32" />
            </div>
          </div>
          <Skeleton className="h-2 w-full" />
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="p-4 rounded-lg bg-muted/50 space-y-3">
            <div className="flex gap-2">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-5 w-16" />
            </div>
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-3/4" />
          </div>
          
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-muted/30">
                <Skeleton className="w-5 h-5 rounded-full" />
                <Skeleton className="h-4 flex-1" />
              </div>
            ))}
          </div>
          
          <div className="flex gap-3 pt-4">
            <Skeleton className="h-10 w-24" />
            <Skeleton className="h-4 flex-1 self-center" />
            <Skeleton className="h-10 w-24" />
          </div>
        </CardContent>
      </Card>
    );
  }

  // No assignment yet
  if (!assignment) {
    return (
      <Card className="border-dashed border-2 border-primary/30">
        <CardHeader className="text-center">
          <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <Calendar className="w-8 h-8 text-primary" />
          </div>
          <CardTitle>Daily AI Assignment</CardTitle>
          <CardDescription>
            Get a personalized practice assignment generated by AI based on your course content
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center">
          <Button onClick={generateAssignment} disabled={isLoading} size="lg" className="gap-2">
            <Sparkles className="w-5 h-5" />
            Generate Today's Assignment
          </Button>
          <p className="text-xs text-muted-foreground mt-4">
            Complete daily assignments to track your progress and improve
          </p>
        </CardContent>
      </Card>
    );
  }

  // Completed assignment with results
  if (assignment.status === "completed" && result) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Trophy className={`w-5 h-5 ${assignment.ai_score >= 60 ? "text-yellow-500" : "text-muted-foreground"}`} />
                Today's Assignment - Complete
              </CardTitle>
              <CardDescription>{format(new Date(assignment.assignment_date), "MMMM d, yyyy")}</CardDescription>
            </div>
            <Badge variant={assignment.ai_score >= 60 ? "default" : "secondary"} className="text-lg px-4 py-2">
              {assignment.ai_score}%
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <Progress value={assignment.ai_score} className="h-3" />
          
          <div className="p-4 rounded-lg bg-muted/50">
            <p className="text-sm">{result.overallFeedback}</p>
          </div>

          {result.areasToReview && result.areasToReview.length > 0 && (
            <div className="p-3 rounded-lg bg-orange-500/10 border border-orange-500/20">
              <p className="text-sm font-medium text-orange-600 mb-2">Topics to Review:</p>
              <ul className="text-sm space-y-1">
                {result.areasToReview.map((topic: string, i: number) => (
                  <li key={i} className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
                    {topic}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-3">
            {result.questionResults?.map((qr: any, idx: number) => (
              <div 
                key={idx} 
                className={`p-3 rounded-lg border ${qr.isCorrect ? "bg-green-50 dark:bg-green-950/20 border-green-200" : "bg-red-50 dark:bg-red-950/20 border-red-200"}`}
              >
                <div className="flex items-start gap-2">
                  {qr.isCorrect ? (
                    <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-red-500 mt-0.5" />
                  )}
                  <div className="flex-1">
                    <p className="text-sm font-medium">{assignment.questions[idx]?.question}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Your answer: {qr.studentAnswer || "Not answered"}
                    </p>
                    {!qr.isCorrect && (
                      <p className="text-xs text-green-600 mt-1">
                        Correct: {assignment.questions[idx]?.correctAnswer}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">{qr.feedback}</p>
                  </div>
                  <Badge variant="outline" className="text-xs">
                    {qr.pointsAwarded}/{assignment.questions[idx]?.points}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  // Active assignment
  const questions = assignment.questions || [];
  const question = questions[currentQuestion];
  const answeredCount = Object.keys(answers).length;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Brain className="w-5 h-5 text-primary" />
              Daily Assignment
            </CardTitle>
            <CardDescription>
              {assignment.lessons?.title || "Practice Questions"} • Question {currentQuestion + 1} of {questions.length}
            </CardDescription>
          </div>
          <Badge variant="outline" className="gap-1">
            <Clock className="w-3 h-3" />
            {format(new Date(), "MMM d")}
          </Badge>
        </div>
        <Progress value={((currentQuestion + 1) / questions.length) * 100} className="h-2" />
      </CardHeader>
      <CardContent className="space-y-6">
        {question && (
          <>
            <div className="p-4 rounded-lg bg-muted/50">
              <div className="flex items-center gap-2 mb-2">
                <Badge variant="secondary" className="text-xs capitalize">
                  {question.type.replace("_", " ")}
                </Badge>
                <Badge variant="outline" className="text-xs">{question.points} pts</Badge>
              </div>
              <p className="font-medium">{question.question}</p>
            </div>

            {question.type === "multiple_choice" && question.options && (
              <RadioGroup 
                value={answers[question.id] || ""} 
                onValueChange={(val) => handleAnswer(question.id, val)}
              >
                {question.options.map((option: string, idx: number) => (
                  <div key={idx} className="flex items-center space-x-3 p-3 rounded-lg hover:bg-muted/50 transition-colors">
                    <RadioGroupItem value={option} id={`q${question.id}-opt${idx}`} />
                    <Label htmlFor={`q${question.id}-opt${idx}`} className="flex-1 cursor-pointer">
                      {option}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            )}

            {question.type === "true_false" && (
              <RadioGroup 
                value={answers[question.id] || ""} 
                onValueChange={(val) => handleAnswer(question.id, val)}
              >
                {["True", "False"].map((option) => (
                  <div key={option} className="flex items-center space-x-3 p-3 rounded-lg hover:bg-muted/50 transition-colors">
                    <RadioGroupItem value={option} id={`q${question.id}-${option}`} />
                    <Label htmlFor={`q${question.id}-${option}`} className="flex-1 cursor-pointer">
                      {option}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            )}

            {question.type === "short_answer" && (
              <Input
                placeholder="Type your answer..."
                value={answers[question.id] || ""}
                onChange={(e) => handleAnswer(question.id, e.target.value)}
                className="text-lg"
              />
            )}
          </>
        )}

        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={() => setCurrentQuestion(Math.max(0, currentQuestion - 1))}
            disabled={currentQuestion === 0}
          >
            Previous
          </Button>
          <div className="flex-1 text-center text-sm text-muted-foreground self-center">
            {answeredCount}/{questions.length} answered
          </div>
          {currentQuestion < questions.length - 1 ? (
            <Button onClick={() => setCurrentQuestion(currentQuestion + 1)}>
              Next
            </Button>
          ) : (
            <Button 
              onClick={submitAssignment} 
              disabled={isSubmitting || answeredCount < questions.length}
              className="gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Grading...
                </>
              ) : (
                "Submit Assignment"
              )}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
