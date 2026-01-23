import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Trophy, 
  Target, 
  CheckCircle2, 
  Circle, 
  Clock,
  RefreshCw,
  ArrowRight,
  PartyPopper
} from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import confetti from "canvas-confetti";

interface MilestoneProgressTrackerProps {
  studentId: string;
}

interface Milestone {
  id: string;
  title: string;
  target_date: string;
  criteria: string;
  status: "pending" | "in_progress" | "completed";
  completed_at: string | null;
  course_id: string | null;
}

const triggerConfetti = () => {
  // Fire confetti from both sides
  const end = Date.now() + 1000;

  const colors = ["#22c55e", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6"];

  (function frame() {
    confetti({
      particleCount: 3,
      angle: 60,
      spread: 55,
      origin: { x: 0 },
      colors: colors,
    });
    confetti({
      particleCount: 3,
      angle: 120,
      spread: 55,
      origin: { x: 1 },
      colors: colors,
    });

    if (Date.now() < end) {
      requestAnimationFrame(frame);
    }
  })();

  // Center burst
  confetti({
    particleCount: 100,
    spread: 70,
    origin: { y: 0.6 },
    colors: colors,
  });
};

export function MilestoneProgressTracker({ studentId }: MilestoneProgressTrackerProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: milestones, isLoading, refetch } = useQuery({
    queryKey: ["student-milestones", studentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("study_plan_milestones")
        .select("*")
        .eq("student_id", studentId)
        .order("created_at", { ascending: true });

      if (error) throw error;
      return data as Milestone[];
    },
    enabled: !!studentId,
  });

  const updateMilestone = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const updateData: any = { status };
      if (status === "completed") {
        updateData.completed_at = new Date().toISOString();
      }

      const { error } = await supabase
        .from("study_plan_milestones")
        .update(updateData)
        .eq("id", id);

      if (error) throw error;
      return status;
    },
    onSuccess: (status) => {
      queryClient.invalidateQueries({ queryKey: ["student-milestones", studentId] });
      if (status === "completed") {
        triggerConfetti();
        toast.success("🎉 Milestone completed! Great job!", {
          icon: <PartyPopper className="w-5 h-5 text-success" />,
          duration: 4000,
        });
      } else {
        toast.success("Milestone updated!");
      }
    },
    onError: (error) => {
      toast.error("Failed to update milestone");
      console.error(error);
    },
  });

  const handleMarkComplete = (id: string) => {
    updateMilestone.mutate({ id, status: "completed" });
  };

  const handleMarkInProgress = (id: string) => {
    updateMilestone.mutate({ id, status: "in_progress" });
  };

  if (isLoading) {
    return (
      <Card className="border-border/50">
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-32" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-20 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!milestones || milestones.length === 0) {
    return (
      <Card className="border-border/50 bg-gradient-to-br from-muted/30 to-muted/10">
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center">
                <Target className="w-6 h-6 text-muted-foreground" />
              </div>
              <div>
                <h3 className="font-semibold">No Milestones Yet</h3>
                <p className="text-sm text-muted-foreground">
                  Generate your AI study plan to get personalized milestones
                </p>
              </div>
            </div>
            <Button 
              variant="student" 
              size="sm"
              onClick={() => navigate("/student/study-plan")}
            >
              Create Study Plan
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const completedCount = milestones.filter(m => m.status === "completed").length;
  const inProgressCount = milestones.filter(m => m.status === "in_progress").length;
  const pendingCount = milestones.filter(m => m.status === "pending").length;
  const progressPercentage = milestones.length > 0 
    ? Math.round((completedCount / milestones.length) * 100) 
    : 0;

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle2 className="w-5 h-5 text-success" />;
      case "in_progress":
        return <Clock className="w-5 h-5 text-warning" />;
      default:
        return <Circle className="w-5 h-5 text-muted-foreground" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "completed":
        return <Badge className="bg-success/10 text-success border-success/30">Completed</Badge>;
      case "in_progress":
        return <Badge className="bg-warning/10 text-warning border-warning/30">In Progress</Badge>;
      default:
        return <Badge variant="secondary">Pending</Badge>;
    }
  };

  return (
    <Card className="border-border/50">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-student-primary to-student-accent flex items-center justify-center">
              <Trophy className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <CardTitle className="font-display text-lg">Study Milestones</CardTitle>
              <CardDescription>Track your learning goals</CardDescription>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => refetch()}
            className="h-8 w-8"
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Progress Overview */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Overall Progress</span>
            <span className="font-semibold">{progressPercentage}%</span>
          </div>
          <Progress value={progressPercentage} className="h-2" />
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{completedCount} completed</span>
            <span>{inProgressCount} in progress</span>
            <span>{pendingCount} pending</span>
          </div>
        </div>

        {/* Milestone List */}
        <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
          {milestones.slice(0, 5).map((milestone) => (
            <div
              key={milestone.id}
              className={`p-3 rounded-lg border transition-colors ${
                milestone.status === "completed"
                  ? "bg-success/5 border-success/20"
                  : milestone.status === "in_progress"
                  ? "bg-warning/5 border-warning/20"
                  : "bg-muted/30 border-border/50"
              }`}
            >
              <div className="flex items-start gap-3">
                {getStatusIcon(milestone.status)}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className={`font-medium text-sm ${
                      milestone.status === "completed" ? "line-through text-muted-foreground" : ""
                    }`}>
                      {milestone.title}
                    </h4>
                    {getStatusBadge(milestone.status)}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                    Target: {milestone.target_date}
                  </p>
                </div>
              </div>
              
              {/* Action buttons */}
              {milestone.status !== "completed" && (
                <div className="mt-2 flex gap-2 ml-8">
                  {milestone.status === "pending" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => handleMarkInProgress(milestone.id)}
                    >
                      Start Working
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs text-success hover:text-success"
                    onClick={() => handleMarkComplete(milestone.id)}
                  >
                    Mark Complete
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>

        {milestones.length > 5 && (
          <Button
            variant="ghost"
            className="w-full text-sm"
            onClick={() => navigate("/student/study-plan")}
          >
            View All {milestones.length} Milestones
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
