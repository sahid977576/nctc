import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import LessonVideoPlayer from "@/components/student/LessonVideoPlayer";
import AIStudyHelper from "@/components/ai/AIStudyHelper";
import AICourseChat from "@/components/ai/AICourseChat";
import { AILessonSummary } from "@/components/ai/AILessonSummary";
import { AIQuizGenerator } from "@/components/ai/AIQuizGenerator";
import { LessonComments } from "@/components/lesson/LessonComments";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { 
  ArrowLeft, 
  BookOpen, 
  CheckCircle2, 
  PlayCircle, 
  Clock,
  ChevronRight,
  Menu
} from "lucide-react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

interface Lesson {
  id: string;
  title: string;
  content: string | null;
  video_url: string | null;
  duration_minutes: number;
  lesson_order: number;
  completed?: boolean;
}

interface Module {
  id: string;
  title: string;
  description: string | null;
  module_order: number;
  lessons: Lesson[];
}

interface Course {
  id: string;
  title: string;
  description: string | null;
}

const StudentLessonViewer = () => {
  const { courseId, lessonId } = useParams<{ courseId: string; lessonId: string }>();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [course, setCourse] = useState<Course | null>(null);
  const [modules, setModules] = useState<Module[]>([]);
  const [currentLesson, setCurrentLesson] = useState<Lesson | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (profile?.id && courseId) {
      fetchCourseData();
    }
  }, [profile?.id, courseId, lessonId]);

  const fetchCourseData = async () => {
    try {
      // Fetch course
      const { data: courseData } = await supabase
        .from("courses")
        .select("id, title, description")
        .eq("id", courseId)
        .single();

      if (courseData) {
        setCourse(courseData);
      }

      // Fetch modules with lessons
      const { data: modulesData } = await supabase
        .from("modules")
        .select("id, title, description, module_order")
        .eq("course_id", courseId)
        .eq("is_published", true)
        .order("module_order");

      if (!modulesData) return;

      const modulesWithLessons: Module[] = [];

      for (const module of modulesData) {
        const { data: lessonsData } = await supabase
          .from("lessons")
          .select("id, title, content, video_url, duration_minutes, lesson_order")
          .eq("module_id", module.id)
          .eq("is_published", true)
          .order("lesson_order");

        if (!lessonsData) continue;

        // Get progress for lessons
        const lessonIds = lessonsData.map(l => l.id);
        const { data: progressData } = await supabase
          .from("student_progress")
          .select("lesson_id, completed")
          .eq("student_id", profile?.id)
          .in("lesson_id", lessonIds);

        const lessonsWithProgress = lessonsData.map(lesson => ({
          ...lesson,
          completed: progressData?.find(p => p.lesson_id === lesson.id)?.completed || false,
        }));

        modulesWithLessons.push({
          ...module,
          lessons: lessonsWithProgress,
        });
      }

      setModules(modulesWithLessons);

      // Set current lesson
      const allLessons = modulesWithLessons.flatMap(m => m.lessons);
      if (lessonId) {
        const lesson = allLessons.find(l => l.id === lessonId);
        if (lesson) {
          setCurrentLesson(lesson);
        }
      } else if (allLessons.length > 0) {
        // Navigate to first incomplete lesson or first lesson
        const firstIncomplete = allLessons.find(l => !l.completed);
        const targetLesson = firstIncomplete || allLessons[0];
        navigate(`/student/courses/${courseId}/lessons/${targetLesson.id}`, { replace: true });
      }
    } catch (error) {
      console.error("Error fetching course data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const getAllLessons = () => modules.flatMap(m => m.lessons);

  const getCurrentLessonIndex = () => {
    const allLessons = getAllLessons();
    return allLessons.findIndex(l => l.id === currentLesson?.id);
  };

  const navigateToLesson = (lesson: Lesson) => {
    navigate(`/student/courses/${courseId}/lessons/${lesson.id}`);
    setSidebarOpen(false);
  };

  const handleNext = () => {
    const allLessons = getAllLessons();
    const currentIndex = getCurrentLessonIndex();
    if (currentIndex < allLessons.length - 1) {
      navigateToLesson(allLessons[currentIndex + 1]);
    }
  };

  const handlePrevious = () => {
    const allLessons = getAllLessons();
    const currentIndex = getCurrentLessonIndex();
    if (currentIndex > 0) {
      navigateToLesson(allLessons[currentIndex - 1]);
    }
  };

  const handleLessonComplete = () => {
    // Refresh to update completion status
    fetchCourseData();
  };

  const getCompletionStats = () => {
    const allLessons = getAllLessons();
    const completed = allLessons.filter(l => l.completed).length;
    return { completed, total: allLessons.length };
  };

  const stats = getCompletionStats();
  const currentIndex = getCurrentLessonIndex();
  const allLessons = getAllLessons();

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b">
        <h2 className="font-semibold text-lg line-clamp-2">{course?.title}</h2>
        <p className="text-sm text-muted-foreground mt-1">
          {stats.completed}/{stats.total} lessons completed
        </p>
        <div className="w-full bg-muted rounded-full h-2 mt-2">
          <div 
            className="bg-primary h-2 rounded-full transition-all" 
            style={{ width: `${stats.total > 0 ? (stats.completed / stats.total) * 100 : 0}%` }}
          />
        </div>
      </div>
      <ScrollArea className="flex-1">
        <Accordion type="multiple" defaultValue={modules.map(m => m.id)} className="px-2 py-2">
          {modules.map((module, moduleIndex) => {
            const moduleCompleted = module.lessons.every(l => l.completed);
            const moduleLessonsCompleted = module.lessons.filter(l => l.completed).length;
            
            return (
              <AccordionItem key={module.id} value={module.id} className="border-none">
                <AccordionTrigger className="hover:no-underline py-2 px-2">
                  <div className="flex items-center gap-2 text-left">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold ${
                      moduleCompleted 
                        ? 'bg-green-500 text-white' 
                        : 'bg-muted text-muted-foreground'
                    }`}>
                      {moduleCompleted ? <CheckCircle2 className="w-4 h-4" /> : moduleIndex + 1}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{module.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {moduleLessonsCompleted}/{module.lessons.length} lessons
                      </p>
                    </div>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="pb-0">
                  <div className="space-y-1 pl-8">
                    {module.lessons.map((lesson) => (
                      <button
                        key={lesson.id}
                        onClick={() => navigateToLesson(lesson)}
                        className={`w-full flex items-center gap-2 p-2 rounded-lg text-left transition-colors ${
                          lesson.id === currentLesson?.id
                            ? 'bg-primary/10 text-primary'
                            : 'hover:bg-muted'
                        }`}
                      >
                        {lesson.completed ? (
                          <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                        ) : (
                          <PlayCircle className="w-4 h-4 text-muted-foreground shrink-0" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-sm truncate">{lesson.title}</p>
                          <p className="text-xs text-muted-foreground flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {lesson.duration_minutes} min
                          </p>
                        </div>
                        {lesson.id === currentLesson?.id && (
                          <ChevronRight className="w-4 h-4 shrink-0" />
                        )}
                      </button>
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      </ScrollArea>
    </div>
  );

  if (isLoading) {
    return (
      <DashboardLayout role="student" userName={profile?.full_name || "Student"}>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="student" userName={profile?.full_name || "Student"}>
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/student/courses">
              <ArrowLeft className="w-5 h-5" />
            </Link>
          </Button>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold truncate">{course?.title}</h1>
            <p className="text-sm text-muted-foreground">
              Lesson {currentIndex + 1} of {allLessons.length}
            </p>
          </div>
          <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="lg:hidden">
                <Menu className="w-5 h-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-80 p-0">
              <SidebarContent />
            </SheetContent>
          </Sheet>
        </div>

        <div className="flex gap-6">
          {/* Main Content */}
          <div className="flex-1 min-w-0 space-y-6">
            {currentLesson ? (
              <>
                <LessonVideoPlayer
                  lesson={currentLesson}
                  onComplete={handleLessonComplete}
                  onNext={handleNext}
                  onPrevious={handlePrevious}
                  hasNext={currentIndex < allLessons.length - 1}
                  hasPrevious={currentIndex > 0}
                />
                
                {/* AI Lesson Summary */}
                <AILessonSummary
                  lessonId={currentLesson.id}
                  lessonTitle={currentLesson.title}
                  lessonContent={currentLesson.content || ""}
                />
                
                {/* AI Study Helper */}
                {currentLesson.content && (
                  <AIStudyHelper
                    lessonTitle={currentLesson.title}
                    lessonContent={currentLesson.content}
                  />
                )}
                
                {/* AI Quiz Generator */}
                {currentLesson.content && (
                  <AIQuizGenerator
                    lessonTitle={currentLesson.title}
                    lessonContent={currentLesson.content}
                  />
                )}

                {/* Lesson Comments */}
                <LessonComments lessonId={currentLesson.id} />
              </>
            ) : (
              <Card>
                <CardContent className="py-12 text-center">
                  <BookOpen className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Lessons Available</h3>
                  <p className="text-muted-foreground">
                    This course doesn't have any lessons yet.
                  </p>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Desktop Sidebar */}
          <div className="hidden lg:block w-80 shrink-0">
            <Card className="sticky top-4 overflow-hidden">
              <SidebarContent />
            </Card>
          </div>
        </div>

        {/* AI Course Chat */}
        <AICourseChat
          courseId={courseId}
          courseName={course?.title}
          studentId={profile?.id}
        />
      </div>
    </DashboardLayout>
  );
};

export default StudentLessonViewer;
