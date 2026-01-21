import { useParams, Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import CourseChat from "@/components/chat/CourseChat";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BookOpen, Clock, Users, ArrowLeft, PlayCircle, MessageCircle, Calendar } from "lucide-react";
import { format } from "date-fns";

const StudentCourseDetail = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const { profile } = useAuth();

  const { data: course, isLoading: courseLoading } = useQuery({
    queryKey: ["course", courseId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("courses")
        .select("*, teacher:teacher_id(full_name)")
        .eq("id", courseId)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!courseId,
  });

  const { data: enrollment } = useQuery({
    queryKey: ["enrollment", courseId, profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("enrollments")
        .select("*")
        .eq("course_id", courseId)
        .eq("student_id", profile!.id)
        .single();
      if (error && error.code !== "PGRST116") throw error;
      return data;
    },
    enabled: !!courseId && !!profile?.id,
  });

  const { data: modules = [] } = useQuery({
    queryKey: ["modules", courseId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("modules")
        .select("*, lessons(*)")
        .eq("course_id", courseId)
        .eq("is_published", true)
        .order("module_order");
      if (error) throw error;
      return data;
    },
    enabled: !!courseId,
  });

  const { data: studentCount = 0 } = useQuery({
    queryKey: ["student-count", courseId],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("enrollments")
        .select("*", { count: "exact", head: true })
        .eq("course_id", courseId)
        .eq("status", "active");
      if (error) throw error;
      return count || 0;
    },
    enabled: !!courseId,
  });

  if (courseLoading || !course) {
    return (
      <DashboardLayout role="student" userName={profile?.full_name || "Student"}>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </DashboardLayout>
    );
  }

  const totalLessons = modules.reduce((acc, m) => acc + (m.lessons?.length || 0), 0);

  return (
    <DashboardLayout role="student" userName={profile?.full_name || "Student"} userSubtitle={profile?.roll_number || ""}>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/student/courses">
              <ArrowLeft className="w-5 h-5" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-display font-bold">{course.title}</h1>
            <p className="text-muted-foreground">{course.description}</p>
          </div>
        </div>

        {/* Course Info Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-4 flex items-center gap-3">
              <Clock className="w-5 h-5 text-primary" />
              <div>
                <p className="text-sm text-muted-foreground">Duration</p>
                <p className="font-semibold">{course.duration_months} months</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 flex items-center gap-3">
              <Users className="w-5 h-5 text-primary" />
              <div>
                <p className="text-sm text-muted-foreground">Students</p>
                <p className="font-semibold">{studentCount}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 flex items-center gap-3">
              <BookOpen className="w-5 h-5 text-primary" />
              <div>
                <p className="text-sm text-muted-foreground">Lessons</p>
                <p className="font-semibold">{totalLessons}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 flex items-center gap-3">
              <Calendar className="w-5 h-5 text-primary" />
              <div>
                <p className="text-sm text-muted-foreground">Enrolled</p>
                <p className="font-semibold">
                  {enrollment ? format(new Date(enrollment.enrollment_date), "MMM d, yyyy") : "N/A"}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="content" className="space-y-4">
          <TabsList>
            <TabsTrigger value="content" className="gap-2">
              <BookOpen className="w-4 h-4" />
              Course Content
            </TabsTrigger>
            <TabsTrigger value="chat" className="gap-2">
              <MessageCircle className="w-4 h-4" />
              Discussion
            </TabsTrigger>
          </TabsList>

          <TabsContent value="content" className="space-y-4">
            {modules.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center">
                  <BookOpen className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="font-semibold mb-2">No Content Yet</h3>
                  <p className="text-muted-foreground">Course content will be available soon.</p>
                </CardContent>
              </Card>
            ) : (
              modules.map((module, index) => (
                <Card key={module.id}>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Badge variant="outline">{index + 1}</Badge>
                      {module.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {module.description && (
                      <p className="text-muted-foreground mb-4">{module.description}</p>
                    )}
                    <div className="space-y-2">
                      {module.lessons?.map((lesson: any, lessonIndex: number) => (
                        <div
                          key={lesson.id}
                          className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <span className="text-sm text-muted-foreground w-6">
                              {lessonIndex + 1}.
                            </span>
                            <span>{lesson.title}</span>
                            {lesson.duration_minutes && (
                              <Badge variant="secondary" className="text-xs">
                                {lesson.duration_minutes} min
                              </Badge>
                            )}
                          </div>
                          <Button size="sm" variant="ghost" asChild>
                            <Link to={`/student/courses/${courseId}/lessons/${lesson.id}`}>
                              <PlayCircle className="w-4 h-4 mr-1" />
                              Start
                            </Link>
                          </Button>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>

          <TabsContent value="chat">
            {profile?.id && courseId && (
              <CourseChat
                courseId={courseId}
                courseTitle={course.title}
                currentUserId={profile.id}
                currentUserName={profile.full_name}
              />
            )}
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default StudentCourseDetail;
