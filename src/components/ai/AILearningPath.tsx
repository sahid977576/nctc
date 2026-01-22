import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Route, Loader2, Calendar, Clock, Target, CheckCircle2, BookOpen, Sparkles, Bell, BellOff } from "lucide-react";

interface DailyLesson {
  courseTitle: string;
  lessonTitle: string;
  duration: number;
  lessonId: string;
}

interface DailyPlan {
  day: string;
  studyMinutes: number;
  lessons: DailyLesson[];
  tips: string;
}

interface WeeklySchedule {
  week: number;
  theme: string;
  dailyPlan: DailyPlan[];
  weeklyGoal: string;
  reviewTopics: string[];
}

interface LearningPath {
  weeklySchedule: WeeklySchedule[];
  totalStudyHours: number;
  estimatedCompletionDate: string;
  motivationalMessage: string;
  keyMilestones: { week: number; milestone: string }[];
  courseProgress: any[];
}

interface AILearningPathProps {
  studentId: string;
}

export const AILearningPath = ({ studentId }: AILearningPathProps) => {
  const [learningPath, setLearningPath] = useState<LearningPath | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [goals, setGoals] = useState("");
  const [hoursPerWeek, setHoursPerWeek] = useState("10");
  const [targetWeeks, setTargetWeeks] = useState("12");
  const [remindersEnabled, setRemindersEnabled] = useState(false);
  const [isTogglingReminders, setIsTogglingReminders] = useState(false);
  const { toast } = useToast();

  // Fetch current reminder preference
  useEffect(() => {
    const fetchReminderPreference = async () => {
      const { data } = await supabase
        .from("profiles")
        .select("study_reminders_enabled")
        .eq("id", studentId)
        .single();
      
      if (data) {
        setRemindersEnabled(data.study_reminders_enabled || false);
      }
    };
    fetchReminderPreference();
  }, [studentId]);

  const toggleReminders = async (enabled: boolean) => {
    setIsTogglingReminders(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ study_reminders_enabled: enabled })
        .eq("id", studentId);

      if (error) throw error;

      setRemindersEnabled(enabled);
      toast({
        title: enabled ? "Reminders Enabled" : "Reminders Disabled",
        description: enabled 
          ? "You'll receive email reminders for your scheduled study sessions" 
          : "Study session reminders have been turned off",
      });
    } catch (error: any) {
      toast({
        title: "Failed to update preference",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsTogglingReminders(false);
    }
  };

  const generatePath = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-learning-path", {
        body: {
          studentId,
          goals,
          availableHoursPerWeek: parseInt(hoursPerWeek),
          targetCompletionWeeks: parseInt(targetWeeks),
        },
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);

      setLearningPath(data);
      toast({ title: "Learning Path Created!", description: "Your personalized schedule is ready" });
    } catch (error: any) {
      toast({ title: "Generation failed", description: error.message, variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const ReminderToggle = () => (
    <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border border-border">
      <div className="flex items-center gap-3">
        {remindersEnabled ? (
          <Bell className="w-5 h-5 text-primary" />
        ) : (
          <BellOff className="w-5 h-5 text-muted-foreground" />
        )}
        <div>
          <p className="font-medium text-sm">Study Reminders</p>
          <p className="text-xs text-muted-foreground">
            Get email reminders for scheduled sessions
          </p>
        </div>
      </div>
      <Switch
        checked={remindersEnabled}
        onCheckedChange={toggleReminders}
        disabled={isTogglingReminders}
      />
    </div>
  );

  if (!learningPath) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Route className="w-5 h-5 text-primary" />
            Personalized Learning Path
          </CardTitle>
          <CardDescription>
            Generate a custom study schedule based on your goals and available time
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ReminderToggle />
          <div>
            <Label>Your Learning Goals</Label>
            <Textarea
              placeholder="e.g., Master web development fundamentals, prepare for certification exam..."
              value={goals}
              onChange={(e) => setGoals(e.target.value)}
              className="mt-1"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Hours per Week</Label>
              <Input
                type="number"
                min="1"
                max="40"
                value={hoursPerWeek}
                onChange={(e) => setHoursPerWeek(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label>Target Weeks</Label>
              <Input
                type="number"
                min="1"
                max="52"
                value={targetWeeks}
                onChange={(e) => setTargetWeeks(e.target.value)}
                className="mt-1"
              />
            </div>
          </div>
          <Button onClick={generatePath} disabled={isLoading} className="w-full gap-2">
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {isLoading ? "Creating Your Path..." : "Generate Learning Path"}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Route className="w-5 h-5 text-primary" />
              Your Learning Path
            </CardTitle>
            <CardDescription>{learningPath.motivationalMessage}</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => setLearningPath(null)}>
            Regenerate
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Reminder Toggle */}
        <ReminderToggle />

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          <div className="p-4 rounded-lg bg-primary/10 text-center">
            <Clock className="w-6 h-6 mx-auto mb-2 text-primary" />
            <div className="text-2xl font-bold">{learningPath.totalStudyHours}</div>
            <p className="text-xs text-muted-foreground">Total Hours</p>
          </div>
          <div className="p-4 rounded-lg bg-success/10 text-center">
            <Calendar className="w-6 h-6 mx-auto mb-2 text-success" />
            <div className="text-lg font-bold">{learningPath.estimatedCompletionDate}</div>
            <p className="text-xs text-muted-foreground">Est. Completion</p>
          </div>
          <div className="p-4 rounded-lg bg-warning/10 text-center">
            <Target className="w-6 h-6 mx-auto mb-2 text-warning" />
            <div className="text-2xl font-bold">{learningPath.keyMilestones?.length || 0}</div>
            <p className="text-xs text-muted-foreground">Milestones</p>
          </div>
        </div>

        {/* Course Progress */}
        {learningPath.courseProgress && learningPath.courseProgress.length > 0 && (
          <div className="space-y-3">
            <h3 className="font-semibold flex items-center gap-2">
              <BookOpen className="w-4 h-4" /> Course Progress
            </h3>
            {learningPath.courseProgress.map((course: any, idx: number) => (
              <div key={idx} className="p-3 rounded-lg bg-muted/50">
                <div className="flex justify-between items-center mb-2">
                  <span className="font-medium">{course.title}</span>
                  <Badge variant="outline">
                    {course.completedLessons}/{course.totalLessons} lessons
                  </Badge>
                </div>
                <Progress 
                  value={course.totalLessons > 0 ? (course.completedLessons / course.totalLessons) * 100 : 0} 
                  className="h-2" 
                />
                <p className="text-xs text-muted-foreground mt-1">
                  ~{Math.round(course.remainingMinutes / 60)} hours remaining
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Milestones */}
        {learningPath.keyMilestones && learningPath.keyMilestones.length > 0 && (
          <div className="space-y-2">
            <h3 className="font-semibold flex items-center gap-2">
              <Target className="w-4 h-4" /> Key Milestones
            </h3>
            <div className="flex flex-wrap gap-2">
              {learningPath.keyMilestones.map((m, idx) => (
                <Badge key={idx} variant="secondary">
                  Week {m.week}: {m.milestone}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Weekly Schedule */}
        <Accordion type="single" collapsible className="w-full">
          {learningPath.weeklySchedule?.slice(0, 4).map((week, idx) => (
            <AccordionItem key={idx} value={`week-${week.week}`}>
              <AccordionTrigger className="hover:no-underline">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold">
                    {week.week}
                  </div>
                  <div className="text-left">
                    <div className="font-medium">{week.theme}</div>
                    <div className="text-xs text-muted-foreground">{week.weeklyGoal}</div>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="space-y-3 pl-11">
                  {week.dailyPlan?.map((day, dayIdx) => (
                    <div key={dayIdx} className="p-3 rounded-lg bg-muted/30 border border-border/50">
                      <div className="flex justify-between items-center mb-2">
                        <span className="font-medium">{day.day}</span>
                        <Badge variant="outline" className="text-xs">
                          {day.studyMinutes} min
                        </Badge>
                      </div>
                      {day.lessons?.map((lesson, lIdx) => (
                        <div key={lIdx} className="flex items-center gap-2 text-sm py-1">
                          <CheckCircle2 className="w-3 h-3 text-muted-foreground" />
                          <span className="text-muted-foreground">{lesson.courseTitle}:</span>
                          <span>{lesson.lessonTitle}</span>
                        </div>
                      ))}
                      {day.tips && (
                        <p className="text-xs text-muted-foreground mt-2 italic">💡 {day.tips}</p>
                      )}
                    </div>
                  ))}
                  {week.reviewTopics && week.reviewTopics.length > 0 && (
                    <div className="p-2 bg-warning/10 rounded text-sm">
                      <span className="font-medium">Review: </span>
                      {week.reviewTopics.join(", ")}
                    </div>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </CardContent>
    </Card>
  );
};
