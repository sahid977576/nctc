import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  BookOpen, 
  Users, 
  Clock,
  Calendar,
  MoreVertical,
  Loader2
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { RecentCommentsWidget } from "@/components/teacher/RecentCommentsWidget";
import NoticeboardWidget from "@/components/dashboard/NoticeboardWidget";

interface Course {
  id: string;
  title: string;
  duration_months: number;
  enrollmentCount: number;
}

interface Student {
  full_name: string;
  roll_number: string | null;
  course_title: string;
}

const TeacherDashboard = () => {
  const { profile, role, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  
  const [myCourses, setMyCourses] = useState<Course[]>([]);
  const [recentStudents, setRecentStudents] = useState<Student[]>([]);
  const [stats, setStats] = useState({ totalStudents: 0, hoursTaught: 0 });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && (!profile || role !== "teacher")) {
      navigate("/login");
      return;
    }

    if (profile && role === "teacher") {
      fetchData();
    }
  }, [profile, role, authLoading, navigate]);

  const fetchData = async () => {
    try {
      if (!profile?.id) return;

      // Fetch courses taught by this teacher
      const { data: coursesData } = await supabase
        .from("courses")
        .select(`
          id,
          title,
          duration_months,
          enrollments(count)
        `)
        .eq("teacher_id", profile.id)
        .eq("is_active", true);

      if (coursesData) {
        const formattedCourses = coursesData.map((c: any) => ({
          id: c.id,
          title: c.title,
          duration_months: c.duration_months,
          enrollmentCount: c.enrollments?.[0]?.count || 0,
        }));
        setMyCourses(formattedCourses);
      }

      // Fetch students enrolled in teacher's courses
      const { data: enrollmentsData } = await supabase
        .from("enrollments")
        .select(`
          student:profiles(full_name, roll_number),
          course:courses!inner(title, teacher_id)
        `)
        .eq("course.teacher_id", profile.id)
        .limit(5);

      if (enrollmentsData) {
        const students = enrollmentsData.map((e: any) => ({
          full_name: e.student?.full_name || "Unknown",
          roll_number: e.student?.roll_number,
          course_title: e.course?.title || "N/A",
        }));
        setRecentStudents(students);
        setStats({ totalStudents: enrollmentsData.length, hoursTaught: 0 });
      }
    } catch (error) {
      console.error("Error fetching teacher data:", error);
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

  return (
    <DashboardLayout 
      role="teacher" 
      userName={profile?.full_name || "Teacher"} 
      userSubtitle="Instructor"
    >
      <div className="space-y-6">
        {/* Welcome Header */}
        <div className="p-6 rounded-2xl bg-gradient-teacher text-primary-foreground">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold">Good Morning, {profile?.full_name?.split(" ")[0]}! 🎓</h1>
              <p className="text-primary-foreground/80 mt-1">
                You have {myCourses.length} courses assigned
              </p>
            </div>
            <Button className="bg-white/20 hover:bg-white/30 text-primary-foreground">
              <Calendar className="w-4 h-4 mr-2" />
              View Schedule
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid sm:grid-cols-3 gap-4">
          <Card className="border-border/50">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-teacher-primary/10 flex items-center justify-center">
                  <BookOpen className="w-6 h-6 text-teacher-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold font-display">{myCourses.length}</p>
                  <p className="text-sm text-muted-foreground">Active Courses</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border/50">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                  <Users className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold font-display">{stats.totalStudents}</p>
                  <p className="text-sm text-muted-foreground">Total Students</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border/50">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-success/10 flex items-center justify-center">
                  <Clock className="w-6 h-6 text-success" />
                </div>
                <div>
                  <p className="text-2xl font-bold font-display">{stats.hoursTaught}</p>
                  <p className="text-sm text-muted-foreground">Hours Taught</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Left Column - Comments and Notices */}
          <div className="lg:col-span-1 space-y-6">
            {/* Recent Comments Widget */}
            {profile?.id && <RecentCommentsWidget teacherId={profile.id} />}

            {/* Noticeboard Widget */}
            <NoticeboardWidget variant="teacher" maxItems={5} />
          </div>
          
          {/* Right Column - Courses and Students */}
          <div className="lg:col-span-2 grid gap-6">
          {/* My Courses */}
          <Card className="border-border/50">
            <CardHeader>
              <CardTitle className="font-display">My Courses</CardTitle>
              <CardDescription>Courses you're currently teaching</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {myCourses.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No courses assigned yet</p>
              ) : (
                myCourses.map((course) => (
                  <div 
                    key={course.id}
                    className="p-4 rounded-xl border border-border/50 hover:border-teacher-primary/30 hover:shadow-md transition-all"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h3 className="font-medium">{course.title}</h3>
                        <p className="text-sm text-muted-foreground">{course.duration_months} months</p>
                      </div>
                      <button className="p-1 hover:bg-muted rounded">
                        <MoreVertical className="w-5 h-5 text-muted-foreground" />
                      </button>
                    </div>
                    <Badge variant="secondary" className="bg-teacher-primary/10 text-teacher-primary">
                      <Users className="w-3 h-3 mr-1" />
                      {course.enrollmentCount} students
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Student List */}
          <Card className="border-border/50">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="font-display">Recent Students</CardTitle>
                <CardDescription>Students in your courses</CardDescription>
              </div>
              <Button variant="outline" size="sm">View All</Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {recentStudents.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No students enrolled yet</p>
                ) : (
                  recentStudents.map((student, index) => (
                    <div 
                      key={index}
                      className="flex items-center justify-between p-3 rounded-xl bg-muted/50 hover:bg-muted transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-gradient-teacher flex items-center justify-center text-primary-foreground font-bold text-sm">
                          {student.full_name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-medium text-sm">{student.full_name}</p>
                          <p className="text-xs text-muted-foreground font-mono">{student.roll_number || "N/A"}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">{student.course_title}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default TeacherDashboard;
