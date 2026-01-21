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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { BookOpen, Clock, Users, ArrowLeft, Layers, MessageCircle, GraduationCap } from "lucide-react";
import { format } from "date-fns";

const TeacherCourseDetail = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const { profile } = useAuth();

  const { data: course, isLoading: courseLoading } = useQuery({
    queryKey: ["course", courseId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("courses")
        .select("*")
        .eq("id", courseId)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!courseId,
  });

  const { data: enrolledStudents = [] } = useQuery({
    queryKey: ["enrolled-students", courseId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("enrollments")
        .select("*, student:student_id(id, full_name, avatar_url, roll_number, email)")
        .eq("course_id", courseId)
        .eq("status", "active");
      if (error) throw error;
      return data;
    },
    enabled: !!courseId,
  });

  const { data: modules = [] } = useQuery({
    queryKey: ["modules", courseId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("modules")
        .select("*, lessons(*)")
        .eq("course_id", courseId)
        .order("module_order");
      if (error) throw error;
      return data;
    },
    enabled: !!courseId,
  });

  if (courseLoading || !course) {
    return (
      <DashboardLayout role="teacher" userName={profile?.full_name || "Teacher"}>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </DashboardLayout>
    );
  }

  const totalLessons = modules.reduce((acc, m) => acc + (m.lessons?.length || 0), 0);

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <DashboardLayout role="teacher" userName={profile?.full_name || "Teacher"}>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/teacher/courses">
              <ArrowLeft className="w-5 h-5" />
            </Link>
          </Button>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-display font-bold">{course.title}</h1>
              <Badge className={course.is_active ? "bg-green-500/10 text-green-600" : "bg-red-500/10 text-red-600"}>
                {course.is_active ? "Active" : "Inactive"}
              </Badge>
            </div>
            <p className="text-muted-foreground">{course.description}</p>
          </div>
        </div>

        {/* Course Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-4 flex items-center gap-3">
              <Clock className="w-5 h-5 text-teacher-primary" />
              <div>
                <p className="text-sm text-muted-foreground">Duration</p>
                <p className="font-semibold">{course.duration_months} months</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 flex items-center gap-3">
              <Users className="w-5 h-5 text-teacher-primary" />
              <div>
                <p className="text-sm text-muted-foreground">Students</p>
                <p className="font-semibold">{enrolledStudents.length}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 flex items-center gap-3">
              <Layers className="w-5 h-5 text-teacher-primary" />
              <div>
                <p className="text-sm text-muted-foreground">Modules</p>
                <p className="font-semibold">{modules.length}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 flex items-center gap-3">
              <BookOpen className="w-5 h-5 text-teacher-primary" />
              <div>
                <p className="text-sm text-muted-foreground">Lessons</p>
                <p className="font-semibold">{totalLessons}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="students" className="space-y-4">
          <TabsList>
            <TabsTrigger value="students" className="gap-2">
              <GraduationCap className="w-4 h-4" />
              Students ({enrolledStudents.length})
            </TabsTrigger>
            <TabsTrigger value="content" className="gap-2">
              <BookOpen className="w-4 h-4" />
              Content
            </TabsTrigger>
            <TabsTrigger value="chat" className="gap-2">
              <MessageCircle className="w-4 h-4" />
              Discussion
            </TabsTrigger>
          </TabsList>

          <TabsContent value="students" className="space-y-4">
            {enrolledStudents.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center">
                  <Users className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="font-semibold mb-2">No Students Yet</h3>
                  <p className="text-muted-foreground">No students have enrolled in this course yet.</p>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardHeader>
                  <CardTitle>Enrolled Students</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {enrolledStudents.map((enrollment: any) => (
                      <div
                        key={enrollment.id}
                        className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                      >
                        <div className="flex items-center gap-3">
                          <Avatar>
                            <AvatarImage src={enrollment.student?.avatar_url} />
                            <AvatarFallback>
                              {getInitials(enrollment.student?.full_name || "S")}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium">{enrollment.student?.full_name}</p>
                            <p className="text-sm text-muted-foreground">
                              {enrollment.student?.roll_number} • {enrollment.student?.email}
                            </p>
                          </div>
                        </div>
                        <div className="text-right text-sm text-muted-foreground">
                          <p>Enrolled</p>
                          <p>{format(new Date(enrollment.enrollment_date), "MMM d, yyyy")}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="content" className="space-y-4">
            <div className="flex justify-end">
              <Button asChild>
                <Link to="/teacher/modules">
                  <Layers className="w-4 h-4 mr-2" />
                  Manage Modules
                </Link>
              </Button>
            </div>
            {modules.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center">
                  <BookOpen className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="font-semibold mb-2">No Modules Yet</h3>
                  <p className="text-muted-foreground mb-4">Start building your course content.</p>
                  <Button asChild>
                    <Link to="/teacher/modules">Create First Module</Link>
                  </Button>
                </CardContent>
              </Card>
            ) : (
              modules.map((module, index) => (
                <Card key={module.id}>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Badge variant="outline">{index + 1}</Badge>
                      {module.title}
                      <Badge className={module.is_published ? "bg-green-500/10 text-green-600" : "bg-yellow-500/10 text-yellow-600"}>
                        {module.is_published ? "Published" : "Draft"}
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {module.description && (
                      <p className="text-muted-foreground mb-4">{module.description}</p>
                    )}
                    <p className="text-sm">
                      {module.lessons?.length || 0} lesson(s)
                    </p>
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
                isTeacher
              />
            )}
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default TeacherCourseDetail;
