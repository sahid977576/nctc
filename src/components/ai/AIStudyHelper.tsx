import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Sparkles, CheckCircle, XCircle, BookOpen, Loader2, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface Question {
  type: "multiple_choice" | "true_false" | "short_answer";
  question: string;
  options?: string[];
  correct_answer: string;
  explanation: string;
}

interface AIStudyHelperProps {
  lessonTitle: string;
  lessonContent: string;
}

const AIStudyHelper = ({ lessonTitle, lessonContent }: AIStudyHelperProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [userAnswers, setUserAnswers] = useState<Record<number, string>>({});
  const [showResults, setShowResults] = useState(false);
  const { toast } = useToast();

  const generateQuestions = async () => {
    if (!lessonContent || lessonContent.trim().length < 50) {
      toast({
        title: "Insufficient Content",
        description: "The lesson needs more content to generate practice questions.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    setQuestions([]);
    setUserAnswers({});
    setShowResults(false);

    try {
      const { data, error } = await supabase.functions.invoke("ai-study-helper", {
        body: {
          lessonTitle,
          lessonContent: lessonContent.substring(0, 5000), // Limit content length
          questionCount: 5,
        },
      });

      if (error) throw error;

      if (data.questions && Array.isArray(data.questions)) {
        setQuestions(data.questions);
        toast({
          title: "Questions Generated!",
          description: `${data.questions.length} practice questions ready for you.`,
        });
      } else {
        throw new Error("Invalid response format");
      }
    } catch (error: any) {
      console.error("Error generating questions:", error);
      toast({
        title: "Generation Failed",
        description: error.message || "Failed to generate questions. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleAnswer = (questionIndex: number, answer: string) => {
    setUserAnswers((prev) => ({ ...prev, [questionIndex]: answer }));
  };

  const checkAnswers = () => {
    setShowResults(true);
    const correctCount = questions.filter(
      (q, i) => userAnswers[i]?.toLowerCase().trim() === q.correct_answer.toLowerCase().trim()
    ).length;
    
    toast({
      title: "Results",
      description: `You got ${correctCount} out of ${questions.length} correct!`,
    });
  };

  const resetQuiz = () => {
    setUserAnswers({});
    setShowResults(false);
  };

  const isCorrect = (index: number) => {
    return userAnswers[index]?.toLowerCase().trim() === questions[index]?.correct_answer.toLowerCase().trim();
  };

  if (questions.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center justify-center py-8">
          <Sparkles className="w-12 h-12 text-primary mb-4" />
          <h3 className="text-lg font-semibold mb-2">AI Study Helper</h3>
          <p className="text-muted-foreground text-center mb-4">
            Generate practice questions based on this lesson to test your understanding
          </p>
          <Button onClick={generateQuestions} disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 mr-2" />
                Generate Practice Questions
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    );
  }

  const answeredCount = Object.keys(userAnswers).length;
  const correctCount = showResults
    ? questions.filter((_, i) => isCorrect(i)).length
    : 0;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <BookOpen className="w-5 h-5" />
          Practice Questions
        </CardTitle>
        <div className="flex items-center gap-2">
          {showResults && (
            <Badge variant={correctCount === questions.length ? "default" : "secondary"}>
              {correctCount}/{questions.length} Correct
            </Badge>
          )}
          <Button variant="outline" size="sm" onClick={generateQuestions} disabled={isLoading}>
            <RefreshCw className={`w-4 h-4 mr-1 ${isLoading ? "animate-spin" : ""}`} />
            New Questions
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {questions.map((q, index) => (
          <div
            key={index}
            className={`p-4 rounded-lg border transition-colors ${
              showResults
                ? isCorrect(index)
                  ? "bg-green-500/5 border-green-500/30"
                  : "bg-red-500/5 border-red-500/30"
                : "bg-muted/30"
            }`}
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="font-semibold">Q{index + 1}.</span>
                <Badge variant="outline" className="text-xs">
                  {q.type.replace("_", " ")}
                </Badge>
              </div>
              {showResults && (
                isCorrect(index) ? (
                  <CheckCircle className="w-5 h-5 text-green-500" />
                ) : (
                  <XCircle className="w-5 h-5 text-red-500" />
                )
              )}
            </div>
            
            <p className="mb-3">{q.question}</p>

            {q.type === "multiple_choice" && q.options && (
              <RadioGroup
                value={userAnswers[index] || ""}
                onValueChange={(v) => handleAnswer(index, v)}
                disabled={showResults}
                className="space-y-2"
              >
                {q.options.map((option, optIndex) => (
                  <div
                    key={optIndex}
                    className={`flex items-center space-x-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      showResults
                        ? option.toLowerCase().trim() === q.correct_answer.toLowerCase().trim()
                          ? "bg-green-500/10 border-green-500/50"
                          : userAnswers[index] === option
                            ? "bg-red-500/10 border-red-500/50"
                            : ""
                        : userAnswers[index] === option
                          ? "bg-primary/10 border-primary"
                          : "hover:bg-muted"
                    }`}
                    onClick={() => !showResults && handleAnswer(index, option)}
                  >
                    <RadioGroupItem value={option} id={`q${index}-${optIndex}`} />
                    <Label htmlFor={`q${index}-${optIndex}`} className="flex-1 cursor-pointer">
                      {option}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            )}

            {q.type === "true_false" && (
              <RadioGroup
                value={userAnswers[index] || ""}
                onValueChange={(v) => handleAnswer(index, v)}
                disabled={showResults}
                className="flex gap-4"
              >
                {["True", "False"].map((option) => (
                  <div
                    key={option}
                    className={`flex items-center space-x-2 p-3 rounded-lg border cursor-pointer transition-colors ${
                      showResults
                        ? option.toLowerCase() === q.correct_answer.toLowerCase()
                          ? "bg-green-500/10 border-green-500/50"
                          : userAnswers[index]?.toLowerCase() === option.toLowerCase()
                            ? "bg-red-500/10 border-red-500/50"
                            : ""
                        : userAnswers[index] === option
                          ? "bg-primary/10 border-primary"
                          : "hover:bg-muted"
                    }`}
                    onClick={() => !showResults && handleAnswer(index, option)}
                  >
                    <RadioGroupItem value={option} id={`q${index}-${option}`} />
                    <Label htmlFor={`q${index}-${option}`} className="cursor-pointer">
                      {option}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            )}

            {q.type === "short_answer" && (
              <Input
                placeholder="Type your answer..."
                value={userAnswers[index] || ""}
                onChange={(e) => handleAnswer(index, e.target.value)}
                disabled={showResults}
                className={showResults ? (isCorrect(index) ? "border-green-500" : "border-red-500") : ""}
              />
            )}

            {showResults && (
              <div className="mt-3 p-3 rounded-lg bg-muted/50">
                <p className="text-sm">
                  <span className="font-medium">Correct Answer: </span>
                  <span className="text-green-600">{q.correct_answer}</span>
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  <span className="font-medium">Explanation: </span>
                  {q.explanation}
                </p>
              </div>
            )}
          </div>
        ))}

        <div className="flex justify-center gap-3 pt-4">
          {!showResults ? (
            <Button
              onClick={checkAnswers}
              disabled={answeredCount < questions.length}
            >
              <CheckCircle className="w-4 h-4 mr-2" />
              Check Answers ({answeredCount}/{questions.length})
            </Button>
          ) : (
            <Button onClick={resetQuiz} variant="outline">
              <RefreshCw className="w-4 h-4 mr-2" />
              Try Again
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default AIStudyHelper;
