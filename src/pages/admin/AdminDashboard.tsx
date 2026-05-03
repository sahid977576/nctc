import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  Users, 
  BookOpen, 
  IndianRupee, 
  TrendingUp,
  Plus,
  ArrowUpRight,
  Loader2,
  GraduationCap,
  Video,
  Award,
  Calendar
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, CartesianGrid, Legend, Tooltip } from "recharts";
import { format, subMonths, startOfMonth, endOfMonth } from "date-fns";
import { 
  RecentRegistrationsWidget, 
  PendingPaymentsWidget, 
  UpcomingLiveClassesWidget,
  QuickStatsWidget 
} from "@/components/admin/DashboardWidgets";

interface StudentWithEnrollment {
  id: string;
  full_name: string;
  roll_number: string | null;
  enrollments: {
    status: string;
    course: {
      title: string;
    };
  }[];
}

interface MonthlyData {
  month: string;
  enrollments: number;
  revenue: number;
}

interface CourseStats {
  name: string;
  value: number;
  color: string;
}

const AdminDashboard = () => {
  const { profile, role, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  
  const [stats, setStats] = useState({
    totalStudents: 0,
    activeCourses: 0,
    totalRevenue: 0,
    monthlyRevenue: 0,
    totalTeachers: 0,
    pendingPayments: 0,
    completedCourses: 0,
    issuedCertificates: 0,
    scheduledClasses: 0,
  });
  const [recentStudents, setRecentStudents] = useState<StudentWithEnrollment[]>([]);
  const [monthlyData, setMonthlyData] = useState<MonthlyData[]>([]);
  const [enrollmentStats, setEnrollmentStats] = useState<CourseStats[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && (!profile || (role !== "admin" && role !== "co_admin"))) {
      navigate("/login");
      return;
    }

    if (profile && role === "admin") {
      fetchData();
    }
  }, [profile, role, authLoading, navigate]);

  const fetchData = async () => {
    try {
      // Fetch total students (profiles with student role)
      const { count: studentCount } = await supabase
        .from("user_roles")
        .select("*", { count: "exact", head: true })
        .eq("role", "student");

      // Fetch total teachers
      const { count: teacherCount } = await supabase
        .from("user_roles")
        .select("*", { count: "exact", head: true })
        .eq("role", "teacher");

      // Fetch active courses
      const { count: courseCount } = await supabase
        .from("courses")
        .select("*", { count: "exact", head: true })
        .eq("is_active", true);

      // Fetch all payments
      const { data: payments } = await supabase
        .from("payments")
        .select("amount, status, payment_date");

      const successfulPayments = payments?.filter(p => p.status === "success") || [];
      const totalRevenue = successfulPayments.reduce((sum, p) => sum + Number(p.amount), 0);
      
      // Current month revenue
      const currentMonthStart = startOfMonth(new Date()).toISOString();
      const monthlyRevenue = successfulPayments
        .filter(p => new Date(p.payment_date) >= new Date(currentMonthStart))
        .reduce((sum, p) => sum + Number(p.amount), 0);

      // Pending payments count
      const { count: pendingPayments } = await supabase
        .from("enrollments")
        .select("*", { count: "exact", head: true })
        .eq("status", "pending_payment");

      // Completed enrollments (course completions)
      const { count: completedCourses } = await supabase
        .from("enrollments")
        .select("*", { count: "exact", head: true })
        .eq("status", "completed");

      // Issued certificates
      const { count: issuedCertificates } = await supabase
        .from("certificates")
        .select("*", { count: "exact", head: true })
        .eq("status", "issued");

      // Scheduled live classes
      const { count: scheduledClasses } = await supabase
        .from("live_classes")
        .select("*", { count: "exact", head: true })
        .eq("status", "scheduled");

      // Fetch recent students with enrollments
      const { data: studentsData } = await supabase
        .from("profiles")
        .select(`
          id,
          full_name,
          roll_number,
          enrollments(
            status,
            course:courses(title)
          )
        `)
        .order("created_at", { ascending: false })
        .limit(5);

      // Calculate monthly enrollment and revenue trends (last 6 months)
      const monthlyTrends: MonthlyData[] = [];
      for (let i = 5; i >= 0; i--) {
        const monthStart = startOfMonth(subMonths(new Date(), i));
        const monthEnd = endOfMonth(subMonths(new Date(), i));
        
        const { count: monthEnrollments } = await supabase
          .from("enrollments")
          .select("*", { count: "exact", head: true })
          .gte("enrollment_date", monthStart.toISOString())
          .lte("enrollment_date", monthEnd.toISOString());

        const monthRevenue = successfulPayments
          .filter(p => {
            const date = new Date(p.payment_date);
            return date >= monthStart && date <= monthEnd;
          })
          .reduce((sum, p) => sum + Number(p.amount), 0);

        monthlyTrends.push({
          month: format(monthStart, "MMM"),
          enrollments: monthEnrollments || 0,
          revenue: monthRevenue,
        });
      }

      // Enrollment status breakdown
      const { data: enrollmentData } = await supabase
        .from("enrollments")
        .select("status");

      const statusCounts: Record<string, number> = {};
      (enrollmentData || []).forEach(e => {
        statusCounts[e.status] = (statusCounts[e.status] || 0) + 1;
      });

      const statusColors: Record<string, string> = {
        active: "hsl(var(--success))",
        pending_payment: "hsl(var(--warning))",
        completed: "hsl(var(--primary))",
        dropped: "hsl(var(--destructive))",
      };

      const enrollmentBreakdown = Object.entries(statusCounts).map(([status, count]) => ({
        name: status.replace("_", " ").replace(/\b\w/g, l => l.toUpperCase()),
        value: count,
        color: statusColors[status] || "hsl(var(--muted))",
      }));

      setStats({
        totalStudents: studentCount || 0,
        activeCourses: courseCount || 0,
        totalRevenue,
        monthlyRevenue,
        totalTeachers: teacherCount || 0,
        pendingPayments: pendingPayments || 0,
        completedCourses: completedCourses || 0,
        issuedCertificates: issuedCertificates || 0,
        scheduledClasses: scheduledClasses || 0,
      });

      if (studentsData) {
        setRecentStudents(studentsData as unknown as StudentWithEnrollment[]);
      }

      setMonthlyData(monthlyTrends);
      setEnrollmentStats(enrollmentBreakdown);
    } catch (error) {
      console.error("Error fetching admin data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const statsCards = [
    {
      title: "Total Students",
      value: stats.totalStudents.toString(),
      icon: Users,
      color: "bg-primary/10 text-primary",
      link: "/admin/students",
    },
    {
      title: "Active Courses",
      value: stats.activeCourses.toString(),
      icon: BookOpen,
      color: "bg-teacher-primary/10 text-teacher-primary",
      link: "/admin/courses",
    },
    {
      title: "Total Revenue",
      value: `₹${stats.totalRevenue.toLocaleString()}`,
      icon: IndianRupee,
      color: "bg-success/10 text-success",
      link: "/admin/payments",
    },
    {
      title: "This Month",
      value: `₹${stats.monthlyRevenue.toLocaleString()}`,
      icon: TrendingUp,
      color: "bg-warning/10 text-warning",
      link: "/admin/payments",
    },
  ];

  const additionalStats = [
    {
      title: "Teachers",
      value: stats.totalTeachers.toString(),
      icon: GraduationCap,
      color: "bg-blue-500/10 text-blue-500",
      link: "/admin/teachers",
    },
    {
      title: "Pending Payments",
      value: stats.pendingPayments.toString(),
      icon: IndianRupee,
      color: "bg-orange-500/10 text-orange-500",
      link: "/admin/payments",
    },
    {
      title: "Certificates Issued",
      value: stats.issuedCertificates.toString(),
      icon: Award,
      color: "bg-purple-500/10 text-purple-500",
      link: "/admin/certificates",
    },
    {
      title: "Scheduled Classes",
      value: stats.scheduledClasses.toString(),
      icon: Video,
      color: "bg-cyan-500/10 text-cyan-500",
      link: "/admin/live-classes",
    },
  ];

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Super Admin"} userSubtitle={profile?.username || ""}>
      <div className="space-y-6">
        {/* Welcome Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold">Welcome back, Admin!</h1>
            <p className="text-muted-foreground">Here's what's happening at NCTC today.</p>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => navigate("/admin/teachers")}>
              <Plus className="w-4 h-4 mr-2" />
              Add Teacher
            </Button>
            <Button variant="admin" onClick={() => navigate("/admin/courses")}>
              <Plus className="w-4 h-4 mr-2" />
              Add Course
            </Button>
          </div>
        </div>

        {/* Main Stats Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {statsCards.map((stat, index) => (
            <Card 
              key={index} 
              className="border-border/50 hover:shadow-md transition-shadow cursor-pointer"
              onClick={() => navigate(stat.link)}
            >
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${stat.color}`}>
                    <stat.icon className="w-6 h-6" />
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-muted-foreground" />
                </div>
                <p className="text-2xl font-bold font-display">{stat.value}</p>
                <p className="text-sm text-muted-foreground">{stat.title}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Additional Stats */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {additionalStats.map((stat, index) => (
            <Card 
              key={index} 
              className="border-border/50 hover:shadow-md transition-shadow cursor-pointer"
              onClick={() => navigate(stat.link)}
            >
              <CardContent className="p-4">
                <div className="flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${stat.color}`}>
                    <stat.icon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xl font-bold">{stat.value}</p>
                    <p className="text-xs text-muted-foreground">{stat.title}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Today's Quick Stats */}
        <QuickStatsWidget />

        {/* Activity Widgets */}
        <div className="grid lg:grid-cols-3 gap-6">
          <RecentRegistrationsWidget />
          <PendingPaymentsWidget />
          <UpcomingLiveClassesWidget />
        </div>

        {/* Charts Section */}
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="border-border/50">
            <CardHeader>
              <CardTitle className="font-display">Monthly Trends</CardTitle>
              <CardDescription>Enrollments and revenue over the last 6 months</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="month" className="text-xs" />
                    <YAxis yAxisId="left" className="text-xs" />
                    <YAxis yAxisId="right" orientation="right" className="text-xs" />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: 'hsl(var(--card))', 
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px'
                      }} 
                    />
                    <Legend />
                    <Bar yAxisId="left" dataKey="enrollments" name="Enrollments" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                    <Bar yAxisId="right" dataKey="revenue" name="Revenue (₹)" fill="hsl(var(--success))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Enrollment Status Breakdown */}
          <Card className="border-border/50">
            <CardHeader>
              <CardTitle className="font-display">Enrollment Status</CardTitle>
              <CardDescription>Distribution of student enrollment status</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[300px] flex items-center justify-center">
                {enrollmentStats.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={enrollmentStats}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={100}
                        paddingAngle={5}
                        dataKey="value"
                        label={({ name, value }) => `${name}: ${value}`}
                      >
                        {enrollmentStats.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-muted-foreground">No enrollment data yet</p>
                )}
              </div>
              {enrollmentStats.length > 0 && (
                <div className="flex flex-wrap gap-4 justify-center mt-4">
                  {enrollmentStats.map((stat, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: stat.color }} />
                      <span className="text-sm text-muted-foreground">{stat.name}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Main Content Grid */}
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Recent Students */}
          <Card className="lg:col-span-2 border-border/50">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="font-display">Recent Enrollments</CardTitle>
                <CardDescription>Latest student registrations</CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={() => navigate("/admin/students")}>
                View All
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {recentStudents.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No students yet</p>
                ) : (
                  recentStudents.map((student, index) => (
                    <div 
                      key={index} 
                      className="flex items-center justify-between p-4 rounded-xl bg-muted/50 hover:bg-muted transition-colors"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-gradient-admin flex items-center justify-center text-primary-foreground font-bold">
                          {student.full_name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-medium">{student.full_name}</p>
                          <p className="text-sm text-muted-foreground font-mono">{student.roll_number || "N/A"}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium">
                          {student.enrollments?.[0]?.course?.title || "No course"}
                        </p>
                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                          student.enrollments?.[0]?.status === "active" 
                            ? "bg-success/10 text-success" 
                            : student.enrollments?.[0]?.status === "completed"
                            ? "bg-primary/10 text-primary"
                            : "bg-warning/10 text-warning"
                        }`}>
                          {student.enrollments?.[0]?.status?.replace("_", " ") || "Not enrolled"}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card className="border-border/50">
            <CardHeader>
              <CardTitle className="font-display">Quick Actions</CardTitle>
              <CardDescription>Common administrative tasks</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button variant="outline" className="w-full justify-start h-12" onClick={() => navigate("/admin/students")}>
                <Users className="w-5 h-5 mr-3 text-primary" />
                Manage Students
              </Button>
              <Button variant="outline" className="w-full justify-start h-12" onClick={() => navigate("/admin/courses")}>
                <BookOpen className="w-5 h-5 mr-3 text-teacher-primary" />
                Manage Courses
              </Button>
              <Button variant="outline" className="w-full justify-start h-12" onClick={() => navigate("/admin/payments")}>
                <IndianRupee className="w-5 h-5 mr-3 text-success" />
                View Payments
              </Button>
              <Button variant="outline" className="w-full justify-start h-12" onClick={() => navigate("/admin/certificates")}>
                <Award className="w-5 h-5 mr-3 text-purple-500" />
                Manage Certificates
              </Button>
              <Button variant="outline" className="w-full justify-start h-12" onClick={() => navigate("/admin/live-classes")}>
                <Video className="w-5 h-5 mr-3 text-cyan-500" />
                Live Classes
              </Button>
              <Button variant="outline" className="w-full justify-start h-12" onClick={() => navigate("/admin/teachers")}>
                <GraduationCap className="w-5 h-5 mr-3 text-blue-500" />
                Manage Teachers
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default AdminDashboard;
