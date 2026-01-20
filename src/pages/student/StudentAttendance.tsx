import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  Video, 
  Calendar, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  TrendingUp,
  Award,
  BarChart3
} from "lucide-react";
import { format, differenceInMinutes } from "date-fns";

const StudentAttendance = () => {
  const { profile } = useAuth();

  // Get student's enrolled course IDs
  const { data: enrolledCourses = [] } = useQuery({
    queryKey: ["student-enrolled-courses-attendance", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return [];
      const { data } = await supabase
        .from("enrollments")
        .select("course_id, courses(id, title)")
        .eq("student_id", profile.id)
        .in("status", ["active", "completed"]);
      return data || [];
    },
    enabled: !!profile?.id,
  });

  // Get all live classes for enrolled courses and public ones
  const { data: allLiveClasses = [], isLoading: loadingClasses } = useQuery({
    queryKey: ["student-all-live-classes", enrolledCourses],
    queryFn: async () => {
      const courseIds = enrolledCourses.map((e: any) => e.course_id);
      
      if (courseIds.length === 0) {
        const { data } = await supabase
          .from("live_classes")
          .select("*, courses(title)")
          .is("course_id", null)
          .in("status", ["completed", "live"]);
        return data || [];
      }
      
      const { data } = await supabase
        .from("live_classes")
        .select("*, courses(title)")
        .or(`course_id.in.(${courseIds.join(",")}),course_id.is.null`)
        .in("status", ["completed", "live"]);
      return data || [];
    },
    enabled: !!profile?.id,
  });

  // Get student's attendance records
  const { data: attendanceRecords = [], isLoading: loadingAttendance } = useQuery({
    queryKey: ["student-attendance-records", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return [];
      const { data } = await supabase
        .from("live_class_attendees")
        .select("*, live_classes(id, title, scheduled_at, duration_minutes, course_id, courses(title))")
        .eq("student_id", profile.id)
        .order("joined_at", { ascending: false });
      return data || [];
    },
    enabled: !!profile?.id,
  });

  // Calculate overall stats
  const totalClasses = allLiveClasses.length;
  const attendedClasses = attendanceRecords.length;
  const overallPercentage = totalClasses > 0 
    ? Math.round((attendedClasses / totalClasses) * 100) 
    : 0;

  // Calculate total time spent
  const totalMinutesAttended = attendanceRecords.reduce((acc: number, record: any) => {
    if (record.joined_at && record.left_at) {
      return acc + differenceInMinutes(new Date(record.left_at), new Date(record.joined_at));
    }
    return acc + (record.live_classes?.duration_minutes || 0);
  }, 0);

  // Calculate per-course attendance
  const courseAttendance = enrolledCourses.map((enrollment: any) => {
    const courseClasses = allLiveClasses.filter(
      (lc: any) => lc.course_id === enrollment.course_id
    );
    const attendedCourseClasses = attendanceRecords.filter(
      (ar: any) => ar.live_classes?.course_id === enrollment.course_id
    );
    const percentage = courseClasses.length > 0 
      ? Math.round((attendedCourseClasses.length / courseClasses.length) * 100) 
      : 0;

    return {
      courseId: enrollment.course_id,
      courseName: enrollment.courses?.title || "Unknown Course",
      totalClasses: courseClasses.length,
      attended: attendedCourseClasses.length,
      percentage,
    };
  });

  // Get attendance status color
  const getAttendanceColor = (percentage: number) => {
    if (percentage >= 80) return "text-success";
    if (percentage >= 60) return "text-warning";
    return "text-destructive";
  };

  const getProgressColor = (percentage: number) => {
    if (percentage >= 80) return "bg-success";
    if (percentage >= 60) return "bg-warning";
    return "bg-destructive";
  };

  const isLoading = loadingClasses || loadingAttendance;

  return (
    <DashboardLayout role="student" userName={profile?.full_name || "Student"}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Live Class Attendance</h1>
          <p className="text-muted-foreground">
            Track your participation in live classes across all courses
          </p>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </div>
        ) : (
          <>
            {/* Overview Stats */}
            <div className="grid gap-4 md:grid-cols-4">
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                      <BarChart3 className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Overall Attendance</p>
                      <p className={`text-2xl font-bold ${getAttendanceColor(overallPercentage)}`}>
                        {overallPercentage}%
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-success/10 flex items-center justify-center">
                      <CheckCircle2 className="w-6 h-6 text-success" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Classes Attended</p>
                      <p className="text-2xl font-bold">{attendedClasses}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center">
                      <Video className="w-6 h-6 text-muted-foreground" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Total Classes</p>
                      <p className="text-2xl font-bold">{totalClasses}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-warning/10 flex items-center justify-center">
                      <Clock className="w-6 h-6 text-warning" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Time Spent</p>
                      <p className="text-2xl font-bold">
                        {Math.floor(totalMinutesAttended / 60)}h {totalMinutesAttended % 60}m
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Course-wise Attendance */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5" />
                  Course-wise Attendance
                </CardTitle>
                <CardDescription>
                  Your attendance percentage for each enrolled course
                </CardDescription>
              </CardHeader>
              <CardContent>
                {courseAttendance.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">
                    No course enrollments found
                  </p>
                ) : (
                  <div className="space-y-6">
                    {courseAttendance.map((course: any) => (
                      <div key={course.courseId} className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{course.courseName}</span>
                            <Badge variant="outline">
                              {course.attended}/{course.totalClasses} classes
                            </Badge>
                          </div>
                          <span className={`font-semibold ${getAttendanceColor(course.percentage)}`}>
                            {course.percentage}%
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-muted overflow-hidden">
                          <div 
                            className={`h-full rounded-full transition-all duration-500 ${getProgressColor(course.percentage)}`}
                            style={{ width: `${course.percentage}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Attendance Grade */}
            <Card className="border-primary/20">
              <CardContent className="py-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                      <Award className="w-8 h-8 text-primary" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold">Attendance Grade</h3>
                      <p className="text-muted-foreground">Based on your overall participation</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`text-4xl font-bold ${getAttendanceColor(overallPercentage)}`}>
                      {overallPercentage >= 90 ? "A+" : 
                       overallPercentage >= 80 ? "A" : 
                       overallPercentage >= 70 ? "B" : 
                       overallPercentage >= 60 ? "C" : 
                       overallPercentage >= 50 ? "D" : "F"}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {overallPercentage >= 80 ? "Excellent" : 
                       overallPercentage >= 60 ? "Good" : 
                       overallPercentage >= 40 ? "Needs Improvement" : "Poor"}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Recent Attendance History */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="w-5 h-5" />
                  Recent Attendance History
                </CardTitle>
                <CardDescription>Your last attended live classes</CardDescription>
              </CardHeader>
              <CardContent>
                {attendanceRecords.length === 0 ? (
                  <div className="text-center py-8">
                    <Video className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                    <p className="text-muted-foreground">No attendance records yet</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      Join your first live class to start tracking attendance
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {attendanceRecords.slice(0, 10).map((record: any) => {
                      const duration = record.joined_at && record.left_at
                        ? differenceInMinutes(new Date(record.left_at), new Date(record.joined_at))
                        : null;

                      return (
                        <div
                          key={record.id}
                          className="flex items-center justify-between p-4 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                        >
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center">
                              <CheckCircle2 className="w-5 h-5 text-success" />
                            </div>
                            <div>
                              <p className="font-medium">
                                {record.live_classes?.title || "Live Class"}
                              </p>
                              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                {record.live_classes?.courses?.title && (
                                  <span>{record.live_classes.courses.title}</span>
                                )}
                                <span>•</span>
                                <span>
                                  {format(new Date(record.joined_at), "MMM d, yyyy 'at' h:mm a")}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="text-right">
                            {duration !== null ? (
                              <>
                                <p className="font-medium">{duration} min</p>
                                <p className="text-sm text-muted-foreground">Duration</p>
                              </>
                            ) : (
                              <Badge variant="outline">Attended</Badge>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </DashboardLayout>
  );
};

export default StudentAttendance;
