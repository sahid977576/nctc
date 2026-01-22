import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Brain, Loader2, CheckCircle2, XCircle, RotateCcw, Trophy, Lightbulb } from "lucide-react";

interface Question {
  id: number;
  type: "multiple_choice" | "true_false" | "fill_blank";
  question: string;
  options?: string[];
  correctAnswer: string;
  explanation: string;
  points: number;
}

interface Quiz {
  quizTitle: string;
  questions: Question[];
  totalPoints: number;
  passingScore: number;
}

interface AIQuizGeneratorProps {
  lessonTitle: string;
  lessonContent: string;
}

export const AIQuizGenerator = ({ lessonTitle, lessonContent }: AIQuizGeneratorProps) => {
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [showResults, setShowResults] = useState(false);
  const [difficulty, setDifficulty] = useState("medium");
  const { toast } = useToast();

  const generateQuiz = async () => {
    if (!lessonContent.trim()) {
      toast({ title: "No content", description: "Lesson content is required", variant: "destructive" });
      return;
    }

    setIsLoading(true);
    setQuiz(null);
    setAnswers({});
    setCurrentQuestion(0);
    setShowResults(false);

    try {
      const { data, error } = await supabase.functions.invoke("ai-quiz-generator", {
        body: { lessonTitle, lessonContent: lessonContent.substring(0, 8000), difficulty, questionCount: 10 },
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);

      setQuiz(data);
      toast({ title: "Quiz Generated!", description: `${data.questions?.length || 0} questions ready` });
    } catch (error: any) {
      toast({ title: "Generation failed", description: error.message, variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleAnswer = (answer: string) => {
    setAnswers(prev => ({ ...prev, [currentQuestion]: answer }));
  };

  const calculateScore = () => {
    if (!quiz) return { score: 0, total: 0, percentage: 0 };
    
    let score = 0;
    quiz.questions.forEach((q, idx) => {
      const userAnswer = answers[idx]?.toLowerCase?.()?.trim();
      const correct = q.correctAnswer?.toLowerCase?.()?.trim();
      if (userAnswer === correct) {
        score += q.points;
      }
    });

    return {
      score,
      total: quiz.totalPoints,
      percentage: Math.round((score / quiz.totalPoints) * 100)
    };
  };

  const submitQuiz = () => {
    setShowResults(true);
    const result = calculateScore();
    toast({
      title: result.percentage >= 60 ? "Great job! 🎉" : "Keep practicing! 💪",
      description: `You scored ${result.score}/${result.total} (${result.percentage}%)`
    });
  };

  const resetQuiz = () => {
    setAnswers({});
    setCurrentQuestion(0);
    setShowResults(false);
  };

  if (!quiz) {
    return (
      <Card className="border-dashed">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Brain className="w-5 h-5 text-primary" />
            AI Practice Quiz
          </CardTitle>
          <CardDescription>Generate a practice quiz from this lesson content</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-4 items-end">
            <div className="flex-1">
              <Label className="text-sm text-muted-foreground mb-2 block">Difficulty</Label>
              <Select value={difficulty} onValueChange={setDifficulty}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="easy">Easy</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="hard">Hard</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={generateQuiz} disabled={isLoading} className="gap-2">
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />}
              {isLoading ? "Generating..." : "Generate Quiz"}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const question = quiz.questions[currentQuestion];
  const isAnswered = answers[currentQuestion] !== undefined;
  const result = showResults ? calculateScore() : null;

  if (showResults) {
    return (
      <Card>
        <CardHeader className="text-center">
          <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <Trophy className={`w-8 h-8 ${result!.percentage >= 60 ? "text-green-500" : "text-orange-500"}`} />
          </div>
          <CardTitle className="text-2xl">Quiz Complete!</CardTitle>
          <CardDescription>{quiz.quizTitle}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="text-center">
            <div className="text-4xl font-bold mb-2">{result!.percentage}%</div>
            <p className="text-muted-foreground">
              {result!.score}/{result!.total} points ({result!.percentage >= 60 ? "Passed" : "Not Passed"})
            </p>
            <Progress value={result!.percentage} className="mt-4 h-3" />
          </div>

          <div className="space-y-4 max-h-96 overflow-y-auto">
            {quiz.questions.map((q, idx) => {
              const userAnswer = answers[idx]?.toLowerCase?.()?.trim();
              const correct = q.correctAnswer?.toLowerCase?.()?.trim();
              const isCorrect = userAnswer === correct;

              return (
                <div key={idx} className={`p-4 rounded-lg border ${isCorrect ? "bg-green-50 dark:bg-green-950/20 border-green-200" : "bg-red-50 dark:bg-red-950/20 border-red-200"}`}>
                  <div className="flex items-start gap-2 mb-2">
                    {isCorrect ? (
                      <CheckCircle2 className="w-5 h-5 text-green-500 mt-0.5" />
                    ) : (
                      <XCircle className="w-5 h-5 text-red-500 mt-0.5" />
                    )}
                    <div className="flex-1">
                      <p className="font-medium text-sm">{q.question}</p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Your answer: <span className={isCorrect ? "text-green-600" : "text-red-600"}>{answers[idx] || "Not answered"}</span>
                      </p>
                      {!isCorrect && (
                        <p className="text-sm text-green-600 mt-1">Correct: {q.correctAnswer}</p>
                      )}
                      <div className="mt-2 p-2 bg-muted/50 rounded text-sm flex items-start gap-2">
                        <Lightbulb className="w-4 h-4 text-yellow-500 mt-0.5 shrink-0" />
                        <span>{q.explanation}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex gap-3">
            <Button variant="outline" onClick={resetQuiz} className="flex-1 gap-2">
              <RotateCcw className="w-4 h-4" /> Try Again
            </Button>
            <Button onClick={() => setQuiz(null)} className="flex-1 gap-2">
              <Brain className="w-4 h-4" /> New Quiz
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg">{quiz.quizTitle}</CardTitle>
            <CardDescription>Question {currentQuestion + 1} of {quiz.questions.length}</CardDescription>
          </div>
          <Badge variant="outline">{question.points} pt{question.points > 1 ? "s" : ""}</Badge>
        </div>
        <Progress value={((currentQuestion + 1) / quiz.questions.length) * 100} className="h-2" />
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="p-4 bg-muted/50 rounded-lg">
          <p className="font-medium">{question.question}</p>
        </div>

        {question.type === "multiple_choice" && question.options && (
          <RadioGroup value={answers[currentQuestion] || ""} onValueChange={handleAnswer}>
            {question.options.map((option, idx) => (
              <div key={idx} className="flex items-center space-x-3 p-3 rounded-lg hover:bg-muted/50 transition-colors">
                <RadioGroupItem value={option} id={`option-${idx}`} />
                <Label htmlFor={`option-${idx}`} className="flex-1 cursor-pointer">{option}</Label>
              </div>
            ))}
          </RadioGroup>
        )}

        {question.type === "true_false" && (
          <RadioGroup value={answers[currentQuestion] || ""} onValueChange={handleAnswer}>
            {["True", "False"].map((option) => (
              <div key={option} className="flex items-center space-x-3 p-3 rounded-lg hover:bg-muted/50 transition-colors">
                <RadioGroupItem value={option} id={option} />
                <Label htmlFor={option} className="flex-1 cursor-pointer">{option}</Label>
              </div>
            ))}
          </RadioGroup>
        )}

        {question.type === "fill_blank" && (
          <Input
            placeholder="Type your answer..."
            value={answers[currentQuestion] || ""}
            onChange={(e) => handleAnswer(e.target.value)}
            className="text-lg"
          />
        )}

        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={() => setCurrentQuestion(Math.max(0, currentQuestion - 1))}
            disabled={currentQuestion === 0}
          >
            Previous
          </Button>
          <div className="flex-1" />
          {currentQuestion < quiz.questions.length - 1 ? (
            <Button onClick={() => setCurrentQuestion(currentQuestion + 1)} disabled={!isAnswered}>
              Next
            </Button>
          ) : (
            <Button onClick={submitQuiz} disabled={Object.keys(answers).length < quiz.questions.length}>
              Submit Quiz
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
