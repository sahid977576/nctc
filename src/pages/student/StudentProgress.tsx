import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { BookOpen, PlayCircle, CheckCircle2, Clock, Trophy, ChevronRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Lesson {
  id: string;
  title: string;
  duration_minutes: number;
  lesson_order: number;
  completed?: boolean;
}

interface Module {
  id: string;
  title: string;
  description: string;
  module_order: number;
  lessons: Lesson[];
}

interface CourseProgress {
  id: string;
  title: string;
  description: string;
  modules: Module[];
  totalLessons: number;
  completedLessons: number;
  progressPercentage: number;
}

const StudentProgress = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [courses, setCourses] = useState<CourseProgress[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (profile?.id) {
      fetchProgress();
    }
  }, [profile?.id]);

  const fetchProgress = async () => {
    try {
      // Get enrolled courses - use explicit FK
      const { data: enrollments } = await supabase
        .from("enrollments")
        .select("course_id, course:courses!enrollments_course_id_fkey(id, title, description)")
        .eq("student_id", profile?.id)
        .in("status", ["active", "pending_payment"]);

      if (!enrollments || enrollments.length === 0) {
        setIsLoading(false);
        return;
      }

      const courseProgressData: CourseProgress[] = [];

      for (const enrollment of enrollments) {
        const course = enrollment.course as any;
        
        // Get modules for this course
        const { data: modules } = await supabase
          .from("modules")
          .select("id, title, description, module_order")
          .eq("course_id", course.id)
          .eq("is_published", true)
          .order("module_order");

        if (!modules) continue;

        const moduleData: Module[] = [];
        let totalLessons = 0;
        let completedLessons = 0;

        for (const module of modules) {
          // Get lessons for this module
          const { data: lessons } = await supabase
            .from("lessons")
            .select("id, title, duration_minutes, lesson_order")
            .eq("module_id", module.id)
            .eq("is_published", true)
            .order("lesson_order");

          if (!lessons) continue;

          // Get progress for these lessons
          const lessonIds = lessons.map(l => l.id);
          const { data: progress } = await supabase
            .from("student_progress")
            .select("lesson_id, completed")
            .eq("student_id", profile?.id)
            .in("lesson_id", lessonIds);

          const lessonsWithProgress = lessons.map(lesson => {
            const lessonProgress = progress?.find(p => p.lesson_id === lesson.id);
            if (lessonProgress?.completed) completedLessons++;
            totalLessons++;
            return {
              ...lesson,
              completed: lessonProgress?.completed || false,
            };
          });

          moduleData.push({
            ...module,
            lessons: lessonsWithProgress,
          });
        }

        courseProgressData.push({
          id: course.id,
          title: course.title,
          description: course.description || "",
          modules: moduleData,
          totalLessons,
          completedLessons,
          progressPercentage: totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0,
        });
      }

      setCourses(courseProgressData);
    } catch (error) {
      console.error("Error fetching progress:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const checkCourseCompletion = async (courseId: string) => {
    try {
      const response = await supabase.functions.invoke('check-course-completion', {
        body: { studentId: profile?.id, courseId }
      });
      
      if (response.data?.success) {
        toast({ 
          title: "🎓 Certificate Issued!", 
          description: `Congratulations! You've earned your certificate. Check your certificates page.`,
        });
      }
    } catch (error) {
      console.error("Error checking completion:", error);
    }
  };

  const markLessonComplete = async (lessonId: string, courseId: string) => {
    try {
      const { error } = await supabase
        .from("student_progress")
        .upsert({
          student_id: profile?.id,
          lesson_id: lessonId,
          completed: true,
          completed_at: new Date().toISOString(),
          progress_percentage: 100,
        }, {
          onConflict: "student_id,lesson_id",
        });

      if (error) throw error;

      toast({ title: "Lesson completed!", description: "Great job! Keep learning." });
      fetchProgress();
      
      // Check if course is now complete for auto-certificate
      setTimeout(() => checkCourseCompletion(courseId), 500);
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const getTotalStats = () => {
    const totalLessons = courses.reduce((sum, c) => sum + c.totalLessons, 0);
    const completedLessons = courses.reduce((sum, c) => sum + c.completedLessons, 0);
    const overallProgress = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
    return { totalLessons, completedLessons, overallProgress };
  };

  const stats = getTotalStats();

  return (
    <DashboardLayout role="student" userName={profile?.full_name || "Student"}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-display font-bold">My Progress</h1>
          <p className="text-muted-foreground">Track your learning journey</p>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </div>
        ) : (
          <>
            {/* Overall Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-primary/20 flex items-center justify-center">
                      <BookOpen className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">{courses.length}</p>
                      <p className="text-sm text-muted-foreground">Active Courses</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-gradient-to-br from-green-500/10 to-green-600/5 border-green-500/20">
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-green-500/20 flex items-center justify-center">
                      <CheckCircle2 className="w-6 h-6 text-green-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">{stats.completedLessons}/{stats.totalLessons}</p>
                      <p className="text-sm text-muted-foreground">Lessons Completed</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-gradient-to-br from-yellow-500/10 to-yellow-600/5 border-yellow-500/20">
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-yellow-500/20 flex items-center justify-center">
                      <Trophy className="w-6 h-6 text-yellow-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">{stats.overallProgress}%</p>
                      <p className="text-sm text-muted-foreground">Overall Progress</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Course Progress */}
            {courses.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <BookOpen className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Active Courses</h3>
                  <p className="text-muted-foreground">Enroll in a course to start tracking your progress.</p>
                </CardContent>
              </Card>
            ) : (
              courses.map((course) => (
                <Card key={course.id}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <BookOpen className="w-5 h-5" />
                          {course.title}
                        </CardTitle>
                        <CardDescription className="mt-1">{course.description}</CardDescription>
                      </div>
                      <Badge variant={course.progressPercentage === 100 ? "default" : "secondary"}>
                        {course.progressPercentage}% Complete
                      </Badge>
                    </div>
                    <Progress value={course.progressPercentage} className="mt-4" />
                    <p className="text-sm text-muted-foreground mt-2">
                      {course.completedLessons} of {course.totalLessons} lessons completed
                    </p>
                  </CardHeader>
                  <CardContent>
                    {course.modules.length === 0 ? (
                      <p className="text-muted-foreground text-center py-4">No modules available yet.</p>
                    ) : (
                      <Accordion type="multiple" className="w-full">
                        {course.modules.map((module, moduleIndex) => {
                          const moduleCompleted = module.lessons.every(l => l.completed);
                          const moduleLessonsCompleted = module.lessons.filter(l => l.completed).length;
                          
                          return (
                            <AccordionItem key={module.id} value={module.id}>
                              <AccordionTrigger className="hover:no-underline">
                                <div className="flex items-center gap-3 text-left">
                                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold ${
                                    moduleCompleted 
                                      ? 'bg-green-500 text-white' 
                                      : 'bg-muted text-muted-foreground'
                                  }`}>
                                    {moduleCompleted ? <CheckCircle2 className="w-4 h-4" /> : moduleIndex + 1}
                                  </div>
                                  <div>
                                    <p className="font-semibold">{module.title}</p>
                                    <p className="text-sm text-muted-foreground">
                                      {moduleLessonsCompleted}/{module.lessons.length} lessons
                                    </p>
                                  </div>
                                </div>
                              </AccordionTrigger>
                              <AccordionContent>
                                <div className="space-y-2 pl-11">
                                  {module.lessons.map((lesson) => (
                                    <div
                                      key={lesson.id}
                                      className={`flex items-center justify-between p-3 rounded-lg border ${
                                        lesson.completed ? 'bg-green-500/5 border-green-500/20' : 'bg-muted/30'
                                      }`}
                                    >
                                      <div className="flex items-center gap-3">
                                        {lesson.completed ? (
                                          <CheckCircle2 className="w-5 h-5 text-green-500" />
                                        ) : (
                                          <PlayCircle className="w-5 h-5 text-muted-foreground" />
                                        )}
                                        <div>
                                          <p className="font-medium text-sm">{lesson.title}</p>
                                          <p className="text-xs text-muted-foreground flex items-center gap-1">
                                            <Clock className="w-3 h-3" />
                                            {lesson.duration_minutes} min
                                          </p>
                                        </div>
                                      </div>
                                      {!lesson.completed && (
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          onClick={() => markLessonComplete(lesson.id, course.id)}
                                        >
                                          Mark Complete
                                          <ChevronRight className="w-4 h-4 ml-1" />
                                        </Button>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </AccordionContent>
                            </AccordionItem>
                          );
                        })}
                      </Accordion>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
};

export default StudentProgress;
