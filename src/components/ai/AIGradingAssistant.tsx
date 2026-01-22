import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Sparkles, Loader2, CheckCircle, AlertTriangle, BookOpen, Target, Star } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface Question {
  id: string;
  question_text: string;
  question_type: string;
  correct_answer: string;
  marks: number;
}

interface AIGradingAssistantProps {
  questions: Question[];
  studentAnswers: Record<string, string>;
  examTitle: string;
  totalMarks: number;
  onUseFeedback?: (feedback: string) => void;
}

interface GradingFeedback {
  overallFeedback: string;
  strengths: string[];
  improvements: string[];
  questionFeedback: {
    questionNumber: number;
    isCorrect: boolean;
    feedback: string;
  }[];
  studyRecommendations: string[];
  encouragement: string;
}

const AIGradingAssistant = ({
  questions,
  studentAnswers,
  examTitle,
  totalMarks,
  onUseFeedback,
}: AIGradingAssistantProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const [feedback, setFeedback] = useState<GradingFeedback | null>(null);
  const { toast } = useToast();

  const generateFeedback = async () => {
    setIsLoading(true);
    setFeedback(null);

    try {
      const { data, error } = await supabase.functions.invoke("ai-grading-assistant", {
        body: {
          questions,
          studentAnswers,
          examTitle,
          totalMarks,
        },
      });

      if (error) throw error;

      setFeedback(data);
      toast({
        title: "AI Feedback Generated",
        description: "Review the AI-generated grading suggestions below.",
      });
    } catch (error: any) {
      console.error("Error generating feedback:", error);
      toast({
        title: "Generation Failed",
        description: error.message || "Failed to generate feedback. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleUseFeedback = () => {
    if (feedback && onUseFeedback) {
      const feedbackText = `${feedback.overallFeedback}\n\nStrengths:\n${feedback.strengths.map(s => `• ${s}`).join("\n")}\n\nAreas for Improvement:\n${feedback.improvements.map(i => `• ${i}`).join("\n")}\n\nStudy Recommendations:\n${feedback.studyRecommendations.map(r => `• ${r}`).join("\n")}\n\n${feedback.encouragement}`;
      onUseFeedback(feedbackText);
    }
  };

  if (!feedback) {
    return (
      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="flex flex-col items-center justify-center py-6">
          <Sparkles className="w-8 h-8 text-primary mb-3" />
          <h3 className="font-semibold mb-2">AI Grading Assistant</h3>
          <p className="text-sm text-muted-foreground text-center mb-4">
            Get AI-generated feedback and grading suggestions for this submission
          </p>
          <Button onClick={generateFeedback} disabled={isLoading} size="sm">
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 mr-2" />
                Generate AI Feedback
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-primary/20">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="w-5 h-5 text-primary" />
            AI Grading Suggestions
          </CardTitle>
          <Button variant="outline" size="sm" onClick={generateFeedback} disabled={isLoading}>
            Regenerate
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Overall Feedback */}
        <div className="p-3 rounded-lg bg-muted/50">
          <p className="text-sm">{feedback.overallFeedback}</p>
        </div>

        {/* Strengths */}
        {feedback.strengths.length > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle className="w-4 h-4 text-green-500" />
              <h4 className="font-medium text-sm">Strengths</h4>
            </div>
            <ul className="space-y-1">
              {feedback.strengths.map((strength, i) => (
                <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                  <Star className="w-3 h-3 mt-1 text-green-500 flex-shrink-0" />
                  {strength}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Areas for Improvement */}
        {feedback.improvements.length > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="w-4 h-4 text-orange-500" />
              <h4 className="font-medium text-sm">Areas for Improvement</h4>
            </div>
            <ul className="space-y-1">
              {feedback.improvements.map((improvement, i) => (
                <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                  <Target className="w-3 h-3 mt-1 text-orange-500 flex-shrink-0" />
                  {improvement}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Study Recommendations */}
        {feedback.studyRecommendations.length > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <BookOpen className="w-4 h-4 text-blue-500" />
              <h4 className="font-medium text-sm">Study Recommendations</h4>
            </div>
            <div className="flex flex-wrap gap-2">
              {feedback.studyRecommendations.map((rec, i) => (
                <Badge key={i} variant="secondary" className="text-xs">
                  {rec}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Encouragement */}
        <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
          <p className="text-sm italic text-primary">{feedback.encouragement}</p>
        </div>

        {/* Use Feedback Button */}
        {onUseFeedback && (
          <Button onClick={handleUseFeedback} className="w-full" variant="outline">
            Use This Feedback
          </Button>
        )}
      </CardContent>
    </Card>
  );
};

export default AIGradingAssistant;
