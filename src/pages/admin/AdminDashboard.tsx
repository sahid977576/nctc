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
  Loader2
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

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

const AdminDashboard = () => {
  const { profile, role, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  
  const [stats, setStats] = useState({
    totalStudents: 0,
    activeCourses: 0,
    totalRevenue: 0,
    monthlyRevenue: 0,
  });
  const [recentStudents, setRecentStudents] = useState<StudentWithEnrollment[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && (!profile || role !== "admin")) {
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

      // Fetch active courses
      const { count: courseCount } = await supabase
        .from("courses")
        .select("*", { count: "exact", head: true })
        .eq("is_active", true);

      // Fetch total revenue from successful payments
      const { data: payments } = await supabase
        .from("payments")
        .select("amount")
        .eq("status", "success");

      const totalRevenue = payments?.reduce((sum, p) => sum + Number(p.amount), 0) || 0;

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

      setStats({
        totalStudents: studentCount || 0,
        activeCourses: courseCount || 0,
        totalRevenue,
        monthlyRevenue: 0,
      });

      if (studentsData) {
        setRecentStudents(studentsData as unknown as StudentWithEnrollment[]);
      }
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
      change: "+12%",
      trend: "up",
      icon: Users,
      color: "bg-primary/10 text-primary",
      link: "/admin/students",
    },
    {
      title: "Active Courses",
      value: stats.activeCourses.toString(),
      change: "+3",
      trend: "up",
      icon: BookOpen,
      color: "bg-teacher-primary/10 text-teacher-primary",
      link: "/admin/courses",
    },
    {
      title: "Total Revenue",
      value: `₹${stats.totalRevenue.toLocaleString()}`,
      change: "+8%",
      trend: "up",
      icon: IndianRupee,
      color: "bg-success/10 text-success",
      link: "/admin/payments",
    },
    {
      title: "This Month",
      value: `₹${stats.monthlyRevenue.toLocaleString()}`,
      change: "0%",
      trend: "up",
      icon: TrendingUp,
      color: "bg-warning/10 text-warning",
      link: "/admin/payments",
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

        {/* Stats Grid */}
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
                  <div className="flex items-center gap-1 text-sm font-medium text-success">
                    {stat.change}
                    <ArrowUpRight className="w-4 h-4" />
                  </div>
                </div>
                <p className="text-2xl font-bold font-display">{stat.value}</p>
                <p className="text-sm text-muted-foreground">{stat.title}</p>
              </CardContent>
            </Card>
          ))}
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
                            : "bg-warning/10 text-warning"
                        }`}>
                          {student.enrollments?.[0]?.status || "Not enrolled"}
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
                <TrendingUp className="w-5 h-5 mr-3 text-student-primary" />
                Manage Certificates
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default AdminDashboard;
