import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell
} from "recharts";
import { TrendingUp, Target, Award, Calendar, Brain, BookOpen } from "lucide-react";
import { format, subDays } from "date-fns";

interface PerformanceAnalyticsProps {
  studentId: string;
}

export const PerformanceAnalytics = ({ studentId }: PerformanceAnalyticsProps) => {
  const { data: analytics, isLoading } = useQuery({
    queryKey: ["student-performance", studentId],
    queryFn: async () => {
      // Fetch daily assignments for the last 30 days
      const thirtyDaysAgo = subDays(new Date(), 30).toISOString();
      
      const { data: assignments } = await supabase
        .from("daily_assignments")
        .select("*")
        .eq("student_id", studentId)
        .gte("created_at", thirtyDaysAgo)
        .order("assignment_date", { ascending: true });

      // Fetch exam submissions
      const { data: examSubmissions } = await supabase
        .from("exam_submissions")
        .select("*, exams(title)")
        .eq("student_id", studentId)
        .eq("status", "graded");

      // Fetch lesson progress
      const { data: progress } = await supabase
        .from("student_progress")
        .select("*, lessons(title, duration_minutes)")
        .eq("student_id", studentId);

      // Process data for charts
      const dailyScores = assignments?.filter(a => a.status === "completed").map(a => ({
        date: format(new Date(a.assignment_date), "MMM d"),
        score: a.ai_score || 0,
      })) || [];

      const examScores = examSubmissions?.map(e => ({
        name: (e.exams as any)?.title?.substring(0, 15) || "Exam",
        score: e.percentage || 0,
        passed: e.passed,
      })) || [];

      // Calculate stats
      const completedAssignments = assignments?.filter(a => a.status === "completed") || [];
      const avgDailyScore = completedAssignments.length > 0
        ? Math.round(completedAssignments.reduce((sum, a) => sum + (a.ai_score || 0), 0) / completedAssignments.length)
        : 0;

      const avgExamScore = examSubmissions && examSubmissions.length > 0
        ? Math.round(examSubmissions.reduce((sum, e) => sum + (e.percentage || 0), 0) / examSubmissions.length)
        : 0;

      const completedLessons = progress?.filter(p => p.completed).length || 0;
      const totalLessons = progress?.length || 0;
      const completionRate = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

      const totalStudyTime = progress?.reduce((sum, p) => sum + (p.time_spent_minutes || 0), 0) || 0;

      // Streak calculation
      let streak = 0;
      const sortedAssignments = [...(assignments || [])].sort((a, b) => 
        new Date(b.assignment_date).getTime() - new Date(a.assignment_date).getTime()
      );
      
      for (const assignment of sortedAssignments) {
        if (assignment.status === "completed") {
          streak++;
        } else {
          break;
        }
      }

      return {
        dailyScores,
        examScores,
        avgDailyScore,
        avgExamScore,
        completedAssignments: completedAssignments.length,
        totalAssignments: assignments?.length || 0,
        completedLessons,
        totalLessons,
        completionRate,
        totalStudyTime,
        streak,
        examsPassed: examSubmissions?.filter(e => e.passed).length || 0,
        totalExams: examSubmissions?.length || 0,
      };
    },
    enabled: !!studentId,
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto" />
        </CardContent>
      </Card>
    );
  }

  const COLORS = ["hsl(var(--primary))", "hsl(var(--muted))"];

  return (
    <div className="space-y-6">
      {/* Stats Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Brain className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{analytics?.avgDailyScore || 0}%</p>
                <p className="text-xs text-muted-foreground">Avg Daily Score</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-500/10">
                <Target className="w-5 h-5 text-green-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{analytics?.avgExamScore || 0}%</p>
                <p className="text-xs text-muted-foreground">Avg Exam Score</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-orange-500/10">
                <Calendar className="w-5 h-5 text-orange-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{analytics?.streak || 0}</p>
                <p className="text-xs text-muted-foreground">Day Streak</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-purple-500/10">
                <BookOpen className="w-5 h-5 text-purple-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{Math.round((analytics?.totalStudyTime || 0) / 60)}h</p>
                <p className="text-xs text-muted-foreground">Study Time</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Daily Score Trend */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              Daily Assignment Scores
            </CardTitle>
            <CardDescription>Your performance over the last 30 days</CardDescription>
          </CardHeader>
          <CardContent>
            {analytics?.dailyScores && analytics.dailyScores.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={analytics.dailyScores}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="date" className="text-xs" tick={{ fontSize: 10 }} />
                  <YAxis domain={[0, 100]} className="text-xs" tick={{ fontSize: 10 }} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px"
                    }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="score" 
                    stroke="hsl(var(--primary))" 
                    strokeWidth={2}
                    dot={{ fill: "hsl(var(--primary))" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[200px] flex items-center justify-center text-muted-foreground">
                No assignment data yet
              </div>
            )}
          </CardContent>
        </Card>

        {/* Exam Scores */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Award className="w-4 h-4" />
              Exam Performance
            </CardTitle>
            <CardDescription>
              {analytics?.examsPassed}/{analytics?.totalExams} exams passed
            </CardDescription>
          </CardHeader>
          <CardContent>
            {analytics?.examScores && analytics.examScores.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={analytics.examScores}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="name" className="text-xs" tick={{ fontSize: 10 }} />
                  <YAxis domain={[0, 100]} className="text-xs" tick={{ fontSize: 10 }} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px"
                    }}
                  />
                  <Bar 
                    dataKey="score" 
                    fill="hsl(var(--primary))"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[200px] flex items-center justify-center text-muted-foreground">
                No exam data yet
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Progress Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Overall Progress</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-3 gap-6">
            <div>
              <div className="flex justify-between mb-2">
                <span className="text-sm text-muted-foreground">Course Completion</span>
                <span className="text-sm font-medium">{analytics?.completionRate}%</span>
              </div>
              <Progress value={analytics?.completionRate || 0} className="h-2" />
              <p className="text-xs text-muted-foreground mt-1">
                {analytics?.completedLessons}/{analytics?.totalLessons} lessons completed
              </p>
            </div>

            <div>
              <div className="flex justify-between mb-2">
                <span className="text-sm text-muted-foreground">Daily Assignments</span>
                <span className="text-sm font-medium">
                  {analytics?.completedAssignments}/{analytics?.totalAssignments}
                </span>
              </div>
              <Progress 
                value={analytics?.totalAssignments ? (analytics.completedAssignments / analytics.totalAssignments) * 100 : 0} 
                className="h-2" 
              />
            </div>

            <div>
              <div className="flex justify-between mb-2">
                <span className="text-sm text-muted-foreground">Exam Pass Rate</span>
                <span className="text-sm font-medium">
                  {analytics?.totalExams ? Math.round((analytics.examsPassed / analytics.totalExams) * 100) : 0}%
                </span>
              </div>
              <Progress 
                value={analytics?.totalExams ? (analytics.examsPassed / analytics.totalExams) * 100 : 0} 
                className="h-2" 
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
