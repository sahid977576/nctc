import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Brain, 
  Calendar, 
  Target, 
  Lightbulb, 
  Trophy, 
  RefreshCw, 
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertCircle,
  Sparkles
} from "lucide-react";
import { toast } from "sonner";

interface StudyPlanProps {
  studentId: string;
  courseId?: string;
}

interface WeeklyGoal {
  goal: string;
  priority: "high" | "medium" | "low";
  estimatedHours: number;
}

interface FocusArea {
  area: string;
  reason: string;
  actionItems: string[];
}

interface StudyTechnique {
  technique: string;
  description: string;
  bestFor: string;
}

interface Milestone {
  title: string;
  targetDate: string;
  criteria: string;
}

interface StudyPlan {
  summary: string;
  weeklyGoals: WeeklyGoal[];
  dailySchedule: Record<string, string[]>;
  focusAreas: FocusArea[];
  studyTechniques: StudyTechnique[];
  milestones: Milestone[];
  motivationalMessage: string;
}

interface PerformanceMetrics {
  overallProgress: number;
  averageExamScore: number;
  assignmentCompletionRate: number;
  attendanceRate: number;
  totalStudyTime: number;
  strengths: string[];
  weaknesses: string[];
}

export function AIPersonalizedStudyPlan({ studentId, courseId }: StudyPlanProps) {
  const [isRefreshing, setIsRefreshing] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["ai-study-plan", studentId, courseId],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("ai-personalized-study-plan", {
        body: { studentId, courseId },
      });

      if (error) throw error;
      return data as {
        success: boolean;
        studentName: string;
        performanceMetrics: PerformanceMetrics;
        studyPlan: StudyPlan;
      };
    },
    staleTime: 1000 * 60 * 30, // 30 minutes
  });

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refetch();
      toast.success("Study plan refreshed!");
    } catch (err) {
      toast.error("Failed to refresh study plan");
    } finally {
      setIsRefreshing(false);
    }
  };

  if (isLoading) {
    return <StudyPlanSkeleton />;
  }

  if (error || !data?.success) {
    return (
      <Card className="border-destructive/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <AlertCircle className="h-5 w-5" />
            Unable to Generate Study Plan
          </CardTitle>
          <CardDescription>
            There was an error generating your personalized study plan.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={handleRefresh} variant="outline">
            <RefreshCw className="mr-2 h-4 w-4" />
            Try Again
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { performanceMetrics, studyPlan } = data;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <Brain className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h2 className="text-2xl font-bold">Your Personalized Study Plan</h2>
            <p className="text-muted-foreground">AI-powered recommendations based on your performance</p>
          </div>
        </div>
        <Button 
          variant="outline" 
          onClick={handleRefresh}
          disabled={isRefreshing}
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          Refresh Plan
        </Button>
      </div>

      {/* Performance Overview */}
      <div className="grid gap-4 md:grid-cols-4">
        <MetricCard
          title="Overall Progress"
          value={`${performanceMetrics.overallProgress}%`}
          icon={TrendingUp}
          color="text-blue-500"
          progress={performanceMetrics.overallProgress}
        />
        <MetricCard
          title="Exam Average"
          value={`${performanceMetrics.averageExamScore}%`}
          icon={Target}
          color="text-green-500"
          progress={performanceMetrics.averageExamScore}
        />
        <MetricCard
          title="Assignments"
          value={`${performanceMetrics.assignmentCompletionRate}%`}
          icon={CheckCircle2}
          color="text-purple-500"
          progress={performanceMetrics.assignmentCompletionRate}
        />
        <MetricCard
          title="Attendance"
          value={`${performanceMetrics.attendanceRate}%`}
          icon={Calendar}
          color="text-orange-500"
          progress={performanceMetrics.attendanceRate}
        />
      </div>

      {/* Strengths & Weaknesses */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              Your Strengths
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {performanceMetrics.strengths.length > 0 ? (
                performanceMetrics.strengths.map((strength, index) => (
                  <Badge key={index} variant="secondary" className="bg-primary/10 text-primary">
                    {strength}
                  </Badge>
                ))
              ) : (
                <p className="text-muted-foreground text-sm">Keep learning to build your strengths!</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2">
              <Target className="h-5 w-5 text-accent-foreground" />
              Areas to Improve
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {performanceMetrics.weaknesses.length > 0 ? (
                performanceMetrics.weaknesses.map((weakness, index) => (
                  <Badge key={index} variant="secondary" className="bg-accent text-accent-foreground">
                    {weakness}
                  </Badge>
                ))
              ) : (
                <p className="text-muted-foreground text-sm">Great job! No major areas of concern.</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Summary */}
      <Card className="bg-gradient-to-r from-primary/5 to-primary/10 border-primary/20">
        <CardContent className="pt-6">
          <p className="text-lg leading-relaxed">{studyPlan.summary}</p>
        </CardContent>
      </Card>

      {/* Tabs for different sections */}
      <Tabs defaultValue="goals" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="goals">Weekly Goals</TabsTrigger>
          <TabsTrigger value="schedule">Daily Schedule</TabsTrigger>
          <TabsTrigger value="techniques">Study Techniques</TabsTrigger>
          <TabsTrigger value="milestones">Milestones</TabsTrigger>
        </TabsList>

        <TabsContent value="goals" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {studyPlan.weeklyGoals.map((goal, index) => (
              <Card key={index}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <Badge
                          variant={goal.priority === "high" ? "destructive" : goal.priority === "medium" ? "default" : "secondary"}
                    >
                      {goal.priority} priority
                    </Badge>
                    <div className="flex items-center gap-1 text-sm text-muted-foreground">
                      <Clock className="h-4 w-4" />
                      {goal.estimatedHours}h
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="font-medium">{goal.goal}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="schedule">
          <Card>
            <CardContent className="pt-6">
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {Object.entries(studyPlan.dailySchedule).map(([day, tasks]) => (
                  <div key={day} className="space-y-2">
                    <h4 className="font-semibold capitalize text-primary">{day}</h4>
                    <ul className="space-y-1">
                      {tasks.map((task, index) => (
                        <li key={index} className="flex items-start gap-2 text-sm">
                          <CheckCircle2 className="h-4 w-4 mt-0.5 text-muted-foreground" />
                          {task}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="techniques" className="space-y-4">
          <Accordion type="single" collapsible className="w-full">
            {studyPlan.studyTechniques.map((technique, index) => (
              <AccordionItem key={index} value={`technique-${index}`}>
                <AccordionTrigger>
                  <div className="flex items-center gap-2">
                    <Lightbulb className="h-5 w-5 text-amber-500" />
                    {technique.technique}
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-2 pl-7">
                    <p>{technique.description}</p>
                    <p className="text-sm text-muted-foreground">
                      <strong>Best for:</strong> {technique.bestFor}
                    </p>
                  </div>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </TabsContent>

        <TabsContent value="milestones" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {studyPlan.milestones.map((milestone, index) => (
              <Card key={index}>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Trophy className="h-5 w-5 text-amber-500" />
                    <CardTitle className="text-lg">{milestone.title}</CardTitle>
                  </div>
                  <CardDescription>Target: {milestone.targetDate}</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">{milestone.criteria}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* Focus Areas */}
      {studyPlan.focusAreas.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5 text-primary" />
              Focus Areas
            </CardTitle>
            <CardDescription>Areas that need extra attention based on your performance</CardDescription>
          </CardHeader>
          <CardContent>
            <Accordion type="single" collapsible className="w-full">
              {studyPlan.focusAreas.map((area, index) => (
                <AccordionItem key={index} value={`focus-${index}`}>
                  <AccordionTrigger>{area.area}</AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-3">
                      <p className="text-muted-foreground">{area.reason}</p>
                      <div className="space-y-2">
                        <p className="font-medium">Action Items:</p>
                        <ul className="space-y-1">
                          {area.actionItems.map((item, i) => (
                            <li key={i} className="flex items-start gap-2 text-sm">
                              <CheckCircle2 className="h-4 w-4 mt-0.5 text-green-500" />
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </CardContent>
        </Card>
      )}

      {/* Motivational Message */}
      <Card className="bg-gradient-to-r from-primary to-primary/80 text-primary-foreground">
        <CardContent className="pt-6">
          <div className="flex items-start gap-4">
            <Sparkles className="h-8 w-8 flex-shrink-0" />
            <p className="text-lg font-medium italic">"{studyPlan.motivationalMessage}"</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

interface MetricCardProps {
  title: string;
  value: string;
  icon: React.ElementType;
  color: string;
  progress: number;
}

function MetricCard({ title, value, icon: Icon, color, progress }: MetricCardProps) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between mb-2">
          <Icon className={`h-5 w-5 ${color}`} />
          <span className="text-2xl font-bold">{value}</span>
        </div>
        <p className="text-sm text-muted-foreground mb-2">{title}</p>
        <Progress value={progress} className="h-2" />
      </CardContent>
    </Card>
  );
}

function StudyPlanSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Skeleton className="h-12 w-12 rounded-lg" />
        <div className="space-y-2">
          <Skeleton className="h-6 w-64" />
          <Skeleton className="h-4 w-48" />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
      <Skeleton className="h-24" />
      <Skeleton className="h-64" />
    </div>
  );
}
