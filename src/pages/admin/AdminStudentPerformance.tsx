import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { PerformanceAnalytics } from "@/components/student/PerformanceAnalytics";
import { 
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend 
} from "recharts";
import { 
  Search, Users, TrendingUp, TrendingDown, Award, Brain, Calendar, Loader2, Eye, Download, Mail
} from "lucide-react";
import { format, subDays } from "date-fns";
import { useToast } from "@/hooks/use-toast";

const AdminStudentPerformance = () => {
  const { profile, role, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCourse, setSelectedCourse] = useState<string>("all");
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // Fetch all courses for filter
  const { data: courses = [] } = useQuery({
    queryKey: ["admin-courses"],
    queryFn: async () => {
      const { data } = await supabase.from("courses").select("id, title").eq("is_active", true);
      return data || [];
    },
  });

  // Fetch all students with their performance data
  const { data: studentsData, isLoading } = useQuery({
    queryKey: ["admin-students-performance", selectedCourse],
    queryFn: async () => {
      // Get all student profiles
      const { data: studentRoles } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "student");

      if (!studentRoles || studentRoles.length === 0) return [];

      const userIds = studentRoles.map(r => r.user_id);

      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, user_id, full_name, email, roll_number, avatar_url")
        .in("user_id", userIds);

      if (!profiles) return [];

      // Get enrollments filtered by course if selected
      let enrollmentsQuery = supabase.from("enrollments").select("student_id, course_id, status");
      if (selectedCourse !== "all") {
        enrollmentsQuery = enrollmentsQuery.eq("course_id", selectedCourse);
      }
      const { data: enrollments } = await enrollmentsQuery;

      // Get daily assignments for last 30 days
      const thirtyDaysAgo = subDays(new Date(), 30).toISOString();
      const { data: assignments } = await supabase
        .from("daily_assignments")
        .select("student_id, ai_score, status")
        .gte("created_at", thirtyDaysAgo);

      // Get exam submissions
      const { data: examSubmissions } = await supabase
        .from("exam_submissions")
        .select("student_id, percentage, passed, status")
        .eq("status", "graded");

      // Get lesson progress
      const { data: progress } = await supabase
        .from("student_progress")
        .select("student_id, completed");

      // Calculate metrics for each student
      const studentMetrics = profiles.map(profile => {
        const studentEnrollments = enrollments?.filter(e => e.student_id === profile.id) || [];
        const studentAssignments = assignments?.filter(a => a.student_id === profile.id) || [];
        const completedAssignments = studentAssignments.filter(a => a.status === "completed");
        const studentExams = examSubmissions?.filter(e => e.student_id === profile.id) || [];
        const studentProgress = progress?.filter(p => p.student_id === profile.id) || [];

        const avgDailyScore = completedAssignments.length > 0
          ? Math.round(completedAssignments.reduce((sum, a) => sum + (a.ai_score || 0), 0) / completedAssignments.length)
          : 0;

        const avgExamScore = studentExams.length > 0
          ? Math.round(studentExams.reduce((sum, e) => sum + (e.percentage || 0), 0) / studentExams.length)
          : 0;

        const completedLessons = studentProgress.filter(p => p.completed).length;
        const totalLessons = studentProgress.length;
        const completionRate = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

        const overallScore = Math.round((avgDailyScore * 0.4 + avgExamScore * 0.4 + completionRate * 0.2));

        return {
          ...profile,
          enrollments: studentEnrollments.length,
          avgDailyScore,
          avgExamScore,
          completionRate,
          overallScore,
          completedAssignments: completedAssignments.length,
          totalAssignments: studentAssignments.length,
          examsPassed: studentExams.filter(e => e.passed).length,
          totalExams: studentExams.length,
        };
      });

      // Filter by search and course enrollment
      return studentMetrics
        .filter(s => {
          const matchesSearch = s.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            s.roll_number?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            s.email?.toLowerCase().includes(searchQuery.toLowerCase());
          const matchesCourse = selectedCourse === "all" || s.enrollments > 0;
          return matchesSearch && matchesCourse;
        })
        .sort((a, b) => b.overallScore - a.overallScore);
    },
    enabled: !!profile && role === "admin",
  });

  // Fetch aggregate stats
  const { data: aggregateStats } = useQuery({
    queryKey: ["admin-performance-aggregate"],
    queryFn: async () => {
      const thirtyDaysAgo = subDays(new Date(), 30).toISOString();

      const { data: assignments } = await supabase
        .from("daily_assignments")
        .select("ai_score, status, assignment_date")
        .gte("created_at", thirtyDaysAgo);

      const { data: examSubmissions } = await supabase
        .from("exam_submissions")
        .select("percentage, passed")
        .eq("status", "graded");

      const completed = assignments?.filter(a => a.status === "completed") || [];
      const avgScore = completed.length > 0
        ? Math.round(completed.reduce((sum, a) => sum + (a.ai_score || 0), 0) / completed.length)
        : 0;

      const avgExamScore = examSubmissions && examSubmissions.length > 0
        ? Math.round(examSubmissions.reduce((sum, e) => sum + (e.percentage || 0), 0) / examSubmissions.length)
        : 0;

      const passRate = examSubmissions && examSubmissions.length > 0
        ? Math.round((examSubmissions.filter(e => e.passed).length / examSubmissions.length) * 100)
        : 0;

      // Daily scores trend
      const dailyTrend: Record<string, { total: number; count: number }> = {};
      completed.forEach(a => {
        const date = format(new Date(a.assignment_date), "MMM d");
        if (!dailyTrend[date]) dailyTrend[date] = { total: 0, count: 0 };
        dailyTrend[date].total += a.ai_score || 0;
        dailyTrend[date].count++;
      });

      const trendData = Object.entries(dailyTrend).map(([date, data]) => ({
        date,
        avgScore: Math.round(data.total / data.count),
      })).slice(-14);

      // Score distribution
      const distribution = { excellent: 0, good: 0, average: 0, poor: 0 };
      completed.forEach(a => {
        const score = a.ai_score || 0;
        if (score >= 80) distribution.excellent++;
        else if (score >= 60) distribution.good++;
        else if (score >= 40) distribution.average++;
        else distribution.poor++;
      });

      return {
        avgScore,
        avgExamScore,
        passRate,
        totalAssignments: assignments?.length || 0,
        completedAssignments: completed.length,
        trendData,
        distribution: [
          { name: "Excellent (80+)", value: distribution.excellent, color: "hsl(var(--success))" },
          { name: "Good (60-79)", value: distribution.good, color: "hsl(var(--primary))" },
          { name: "Average (40-59)", value: distribution.average, color: "hsl(var(--warning))" },
          { name: "Poor (<40)", value: distribution.poor, color: "hsl(var(--destructive))" },
        ],
      };
    },
    enabled: !!profile && role === "admin",
  });

  const sendWeeklyReport = async () => {
    try {
      const { error } = await supabase.functions.invoke("send-weekly-performance-report", {
        body: { manual: true },
      });
      if (error) throw error;
      toast({ title: "Reports Sent", description: "Weekly performance reports have been sent to all students" });
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Admin"} userSubtitle="Performance Analytics">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold">Student Performance Analytics</h1>
            <p className="text-muted-foreground">Monitor student progress across all courses</p>
          </div>
          <Button onClick={sendWeeklyReport} className="gap-2">
            <Mail className="w-4 h-4" />
            Send Weekly Reports
          </Button>
        </div>

        {/* Aggregate Stats */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-primary/10">
                  <Brain className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{aggregateStats?.avgScore || 0}%</p>
                  <p className="text-sm text-muted-foreground">Avg Daily Score</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-green-500/10">
                  <Award className="w-6 h-6 text-green-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{aggregateStats?.avgExamScore || 0}%</p>
                  <p className="text-sm text-muted-foreground">Avg Exam Score</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-blue-500/10">
                  <TrendingUp className="w-6 h-6 text-blue-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{aggregateStats?.passRate || 0}%</p>
                  <p className="text-sm text-muted-foreground">Exam Pass Rate</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-purple-500/10">
                  <Calendar className="w-6 h-6 text-purple-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{aggregateStats?.completedAssignments || 0}</p>
                  <p className="text-sm text-muted-foreground">Assignments Done</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Charts */}
        <div className="grid lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Performance Trend (14 Days)</CardTitle>
            </CardHeader>
            <CardContent>
              {aggregateStats?.trendData && aggregateStats.trendData.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={aggregateStats.trendData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="date" className="text-xs" tick={{ fontSize: 10 }} />
                    <YAxis domain={[0, 100]} className="text-xs" tick={{ fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px",
                      }}
                    />
                    <Line type="monotone" dataKey="avgScore" stroke="hsl(var(--primary))" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[250px] flex items-center justify-center text-muted-foreground">
                  No data available
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Score Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              {aggregateStats?.distribution && aggregateStats.distribution.some(d => d.value > 0) ? (
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie
                      data={aggregateStats.distribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {aggregateStats.distribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Legend />
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[250px] flex items-center justify-center text-muted-foreground">
                  No data available
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="w-4 h-4" />
              Individual Student Performance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col sm:flex-row gap-4 mb-6">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search by name, roll number, email..."
                  className="pl-9"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <Select value={selectedCourse} onValueChange={setSelectedCourse}>
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder="Filter by course" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Courses</SelectItem>
                  {courses.map((c: any) => (
                    <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {isLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
              </div>
            ) : (
              <div className="space-y-3">
                {studentsData?.map((student: any) => (
                  <div
                    key={student.id}
                    className="flex items-center gap-4 p-4 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                  >
                    <Avatar className="w-12 h-12">
                      <AvatarImage src={student.avatar_url || undefined} />
                      <AvatarFallback className="bg-primary/10">
                        {student.full_name?.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium">{student.full_name}</p>
                        <Badge variant="outline" className="text-xs">{student.roll_number}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">{student.email}</p>
                    </div>

                    <div className="hidden md:flex items-center gap-6">
                      <div className="text-center">
                        <p className="text-lg font-bold text-primary">{student.avgDailyScore}%</p>
                        <p className="text-xs text-muted-foreground">Daily</p>
                      </div>
                      <div className="text-center">
                        <p className="text-lg font-bold text-success">{student.avgExamScore}%</p>
                        <p className="text-xs text-muted-foreground">Exams</p>
                      </div>
                      <div className="text-center">
                        <p className="text-lg font-bold text-accent-foreground">{student.completionRate}%</p>
                        <p className="text-xs text-muted-foreground">Progress</p>
                      </div>
                      <div className="w-24">
                        <div className="flex justify-between text-xs mb-1">
                          <span>Overall</span>
                          <span className="font-medium">{student.overallScore}%</span>
                        </div>
                        <Progress value={student.overallScore} className="h-2" />
                      </div>
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSelectedStudent(student);
                        setIsDetailOpen(true);
                      }}
                    >
                      <Eye className="w-4 h-4" />
                    </Button>
                  </div>
                ))}

                {studentsData?.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    No students found
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Detail Dialog */}
      <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <Avatar className="w-10 h-10">
                <AvatarImage src={selectedStudent?.avatar_url || undefined} />
                <AvatarFallback>{selectedStudent?.full_name?.charAt(0)}</AvatarFallback>
              </Avatar>
              <div>
                <p>{selectedStudent?.full_name}</p>
                <p className="text-sm font-normal text-muted-foreground">{selectedStudent?.roll_number}</p>
              </div>
            </DialogTitle>
          </DialogHeader>
          {selectedStudent && (
            <PerformanceAnalytics studentId={selectedStudent.id} />
          )}
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default AdminStudentPerformance;
