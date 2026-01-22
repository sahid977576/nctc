import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { GraduationCap, Loader2, Lightbulb, BookOpen, Target, Heart, XCircle, CheckCircle2 } from "lucide-react";

interface Explanation {
  question: string;
  yourAnswer: string;
  correctAnswer: string;
  whyWrong: string;
  whyCorrect: string;
  studyTip: string;
  relatedTopics: string[];
}

interface TutorResponse {
  overallFeedback: string;
  strengths: string[];
  areasToImprove: string[];
  explanations: Explanation[];
  studyPlan: string;
  encouragement: string;
  examTitle: string;
  courseName: string;
  score: number;
  totalMarks: number;
  percentage: number;
  passed: boolean;
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
}

interface AIExamTutorProps {
  submissionId: string;
}

export const AIExamTutor = ({ submissionId }: AIExamTutorProps) => {
  const [tutorResponse, setTutorResponse] = useState<TutorResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const { toast } = useToast();

  const analyzeMistakes = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-exam-tutor", {
        body: { submissionId },
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);

      setTutorResponse(data);
    } catch (error: any) {
      toast({ title: "Analysis failed", description: error.message, variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpen = () => {
    setIsOpen(true);
    if (!tutorResponse) {
      analyzeMistakes();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2" onClick={handleOpen}>
          <GraduationCap className="w-4 h-4" />
          AI Tutor
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-primary" />
            AI Exam Tutor
          </DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-primary mb-4" />
            <p className="text-muted-foreground">Analyzing your exam...</p>
          </div>
        ) : tutorResponse ? (
          <ScrollArea className="flex-1 pr-4">
            <div className="space-y-6">
              {/* Overview */}
              <Card className="bg-gradient-to-r from-primary/10 to-primary/5">
                <CardContent className="pt-6">
                  <div className="text-center mb-4">
                    <h3 className="font-semibold text-lg">{tutorResponse.examTitle}</h3>
                    <p className="text-sm text-muted-foreground">{tutorResponse.courseName}</p>
                  </div>
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div>
                      <div className="text-2xl font-bold">{tutorResponse.percentage?.toFixed(0)}%</div>
                      <p className="text-xs text-muted-foreground">Score</p>
                    </div>
                    <div>
                      <div className="text-2xl font-bold text-green-500">{tutorResponse.correctCount}</div>
                      <p className="text-xs text-muted-foreground">Correct</p>
                    </div>
                    <div>
                      <div className="text-2xl font-bold text-red-500">{tutorResponse.wrongCount}</div>
                      <p className="text-xs text-muted-foreground">Wrong</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Overall Feedback */}
              <div className="p-4 rounded-lg bg-muted/50">
                <p className="text-sm">{tutorResponse.overallFeedback}</p>
              </div>

              {/* Strengths & Areas to Improve */}
              <div className="grid md:grid-cols-2 gap-4">
                {tutorResponse.strengths && tutorResponse.strengths.length > 0 && (
                  <Card className="border-green-200 dark:border-green-900">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm flex items-center gap-2 text-green-600">
                        <CheckCircle2 className="w-4 h-4" /> Strengths
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="text-sm space-y-1">
                        {tutorResponse.strengths.map((s, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="text-green-500 mt-1">•</span>
                            <span>{s}</span>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                )}

                {tutorResponse.areasToImprove && tutorResponse.areasToImprove.length > 0 && (
                  <Card className="border-orange-200 dark:border-orange-900">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm flex items-center gap-2 text-orange-600">
                        <Target className="w-4 h-4" /> Areas to Improve
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="text-sm space-y-1">
                        {tutorResponse.areasToImprove.map((a, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="text-orange-500 mt-1">•</span>
                            <span>{a}</span>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                )}
              </div>

              {/* Detailed Explanations */}
              {tutorResponse.explanations && tutorResponse.explanations.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-3 flex items-center gap-2">
                    <XCircle className="w-4 h-4 text-red-500" />
                    Learn From Your Mistakes
                  </h3>
                  <Accordion type="single" collapsible className="space-y-2">
                    {tutorResponse.explanations.map((exp, idx) => (
                      <AccordionItem key={idx} value={`q-${idx}`} className="border rounded-lg px-4">
                        <AccordionTrigger className="hover:no-underline text-left">
                          <span className="text-sm line-clamp-2">{exp.question}</span>
                        </AccordionTrigger>
                        <AccordionContent className="space-y-4">
                          <div className="grid grid-cols-2 gap-4">
                            <div className="p-3 rounded bg-red-50 dark:bg-red-950/30">
                              <p className="text-xs text-muted-foreground mb-1">Your Answer</p>
                              <p className="text-sm font-medium text-red-600">{exp.yourAnswer}</p>
                            </div>
                            <div className="p-3 rounded bg-green-50 dark:bg-green-950/30">
                              <p className="text-xs text-muted-foreground mb-1">Correct Answer</p>
                              <p className="text-sm font-medium text-green-600">{exp.correctAnswer}</p>
                            </div>
                          </div>

                          <div className="space-y-3 text-sm">
                            <div>
                              <p className="font-medium text-red-600 mb-1">Why your answer was wrong:</p>
                              <p className="text-muted-foreground">{exp.whyWrong}</p>
                            </div>
                            <div>
                              <p className="font-medium text-green-600 mb-1">Why the correct answer is right:</p>
                              <p className="text-muted-foreground">{exp.whyCorrect}</p>
                            </div>
                            <div className="p-3 rounded bg-yellow-50 dark:bg-yellow-950/30 flex items-start gap-2">
                              <Lightbulb className="w-4 h-4 text-yellow-600 mt-0.5" />
                              <div>
                                <p className="font-medium text-yellow-700 dark:text-yellow-500">Study Tip</p>
                                <p className="text-muted-foreground">{exp.studyTip}</p>
                              </div>
                            </div>
                          </div>

                          {exp.relatedTopics && exp.relatedTopics.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              <BookOpen className="w-4 h-4 text-muted-foreground" />
                              {exp.relatedTopics.map((topic, i) => (
                                <Badge key={i} variant="secondary" className="text-xs">
                                  {topic}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </div>
              )}

              {/* Study Plan */}
              {tutorResponse.studyPlan && (
                <Card className="bg-primary/5">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <BookOpen className="w-4 h-4" /> Recommended Study Plan
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm">{tutorResponse.studyPlan}</p>
                  </CardContent>
                </Card>
              )}

              {/* Encouragement */}
              {tutorResponse.encouragement && (
                <div className="p-4 rounded-lg bg-gradient-to-r from-pink-500/10 to-purple-500/10 text-center">
                  <Heart className="w-6 h-6 mx-auto mb-2 text-pink-500" />
                  <p className="text-sm italic">{tutorResponse.encouragement}</p>
                </div>
              )}
            </div>
          </ScrollArea>
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            Failed to load analysis. Please try again.
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
