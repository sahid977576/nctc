import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";
import { MessageSquare, ArrowRight, Reply } from "lucide-react";

interface RecentCommentsWidgetProps {
  teacherId: string;
}

export const RecentCommentsWidget = ({ teacherId }: RecentCommentsWidgetProps) => {
  const navigate = useNavigate();

  const { data: comments = [], isLoading } = useQuery({
    queryKey: ["teacher-unanswered-comments", teacherId],
    queryFn: async () => {
      // First get the teacher's course IDs
      const { data: courses } = await supabase
        .from("courses")
        .select("id")
        .eq("teacher_id", teacherId);

      if (!courses || courses.length === 0) return [];

      const courseIds = courses.map(c => c.id);

      // Get modules for those courses
      const { data: modules } = await supabase
        .from("modules")
        .select("id, course_id")
        .in("course_id", courseIds);

      if (!modules || modules.length === 0) return [];

      const moduleIds = modules.map(m => m.id);

      // Get lessons for those modules
      const { data: lessons } = await supabase
        .from("lessons")
        .select("id, title, module_id")
        .in("module_id", moduleIds);

      if (!lessons || lessons.length === 0) return [];

      const lessonIds = lessons.map(l => l.id);
      const lessonMap = new Map(lessons.map(l => [l.id, l]));
      const moduleMap = new Map(modules.map(m => [m.id, m]));

      // Get recent comments on those lessons that are top-level (no parent)
      const { data: commentsData } = await supabase
        .from("lesson_comments")
        .select(`
          id,
          content,
          created_at,
          lesson_id,
          user_id,
          parent_id
        `)
        .in("lesson_id", lessonIds)
        .is("parent_id", null)
        .order("created_at", { ascending: false })
        .limit(20);

      if (!commentsData) return [];

      // Get all replies to check which comments have teacher replies
      const commentIds = commentsData.map(c => c.id);
      const { data: replies } = await supabase
        .from("lesson_comments")
        .select("parent_id, user_id")
        .in("parent_id", commentIds);

      // Get user profiles for comment authors
      const userIds = [...new Set(commentsData.map(c => c.user_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, user_id, full_name, avatar_url")
        .in("user_id", userIds);

      const profileMap = new Map(profiles?.map(p => [p.user_id, p]) || []);

      // Get teacher's user_id
      const { data: teacherProfile } = await supabase
        .from("profiles")
        .select("user_id")
        .eq("id", teacherId)
        .single();

      const teacherUserId = teacherProfile?.user_id;

      // Filter to comments without teacher replies
      const repliesFromTeacher = new Set(
        replies?.filter(r => r.user_id === teacherUserId).map(r => r.parent_id) || []
      );

      const unansweredComments = commentsData
        .filter(c => !repliesFromTeacher.has(c.id) && c.user_id !== teacherUserId)
        .slice(0, 5)
        .map(c => {
          const lesson = lessonMap.get(c.lesson_id);
          const module = lesson ? moduleMap.get(lesson.module_id) : null;
          const profile = profileMap.get(c.user_id);

          return {
            id: c.id,
            content: c.content,
            createdAt: c.created_at,
            lessonId: c.lesson_id,
            lessonTitle: lesson?.title || "Unknown Lesson",
            courseId: module?.course_id,
            studentName: profile?.full_name || "Student",
            studentAvatar: profile?.avatar_url,
          };
        });

      return unansweredComments;
    },
    enabled: !!teacherId,
  });

  return (
    <Card className="border-border/50">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <div>
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-primary" />
            Student Questions
          </CardTitle>
          <CardDescription className="text-xs">Comments awaiting your reply</CardDescription>
        </div>
        <Badge variant="secondary" className="bg-orange-500/10 text-orange-600">
          {comments.length} pending
        </Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <div className="flex justify-center py-4">
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary" />
          </div>
        ) : comments.length === 0 ? (
          <div className="text-center py-6 text-muted-foreground">
            <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">All caught up! No pending questions.</p>
          </div>
        ) : (
          comments.map((comment: any) => (
            <div
              key={comment.id}
              className="p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors cursor-pointer"
              onClick={() => {
                if (comment.courseId && comment.lessonId) {
                  navigate(`/teacher/courses/${comment.courseId}/lessons/${comment.lessonId}`);
                }
              }}
            >
              <div className="flex items-start gap-3">
                <Avatar className="w-8 h-8">
                  <AvatarImage src={comment.studentAvatar || undefined} />
                  <AvatarFallback className="text-xs bg-primary/10">
                    {comment.studentName?.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-medium">{comment.studentName}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2">{comment.content}</p>
                  <p className="text-xs text-primary mt-1">{comment.lessonTitle}</p>
                </div>
                <Reply className="w-4 h-4 text-muted-foreground shrink-0" />
              </div>
            </div>
          ))
        )}
        {comments.length > 0 && (
          <Button variant="ghost" size="sm" className="w-full" onClick={() => navigate("/teacher/courses")}>
            View All Courses <ArrowRight className="w-3 h-3 ml-1" />
          </Button>
        )}
      </CardContent>
    </Card>
  );
};
