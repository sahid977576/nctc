import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { MessageSquare, Reply, Send, Trash2, Loader2, CheckCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

interface Comment {
  id: string;
  content: string;
  created_at: string;
  user_id: string;
  parent_id: string | null;
  is_answered?: boolean;
  answered_at?: string | null;
  user?: {
    full_name: string;
    avatar_url: string | null;
  };
  replies?: Comment[];
}

interface LessonCommentsProps {
  lessonId: string;
}

// Moved outside to prevent re-creation on every render
const getInitials = (name: string) => {
  return name?.split(" ").map(n => n[0]).join("").toUpperCase() || "U";
};

export function LessonComments({ lessonId }: LessonCommentsProps) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { user, profile, role } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    fetchComments();

    // Subscribe to realtime updates
    const channel = supabase
      .channel('lesson-comments')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'lesson_comments',
          filter: `lesson_id=eq.${lessonId}`,
        },
        () => {
          fetchComments();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [lessonId]);

  const fetchComments = async () => {
    try {
      const { data, error } = await supabase
        .from("lesson_comments")
        .select("*")
        .eq("lesson_id", lessonId)
        .order("created_at", { ascending: true });

      if (error) throw error;

      // Fetch user profiles for all comments
      const userIds = [...new Set(data?.map(c => c.user_id) || [])];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, full_name, avatar_url")
        .in("user_id", userIds);

      const profileMap = new Map(profiles?.map(p => [p.user_id, p]) || []);

      // Organize comments into threads
      const commentsWithUsers = data?.map(c => ({
        ...c,
        user: profileMap.get(c.user_id),
      })) || [];

      const topLevel = commentsWithUsers.filter(c => !c.parent_id);
      const withReplies = topLevel.map(comment => ({
        ...comment,
        replies: commentsWithUsers.filter(c => c.parent_id === comment.id),
      }));

      setComments(withReplies);
    } catch (error) {
      console.error("Error fetching comments:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmitComment = async () => {
    if (!newComment.trim() || !user) return;

    setIsSubmitting(true);
    try {
      const { error } = await supabase.from("lesson_comments").insert({
        lesson_id: lessonId,
        user_id: user.id,
        content: newComment.trim(),
      });

      if (error) throw error;

      setNewComment("");
      toast({
        title: "Comment posted",
        description: "Your comment has been added successfully.",
      });
    } catch (error: any) {
      toast({
        title: "Failed to post comment",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitReply = async (parentId: string) => {
    if (!replyContent.trim() || !user) return;

    setIsSubmitting(true);
    try {
      const { data: newReply, error } = await supabase.from("lesson_comments").insert({
        lesson_id: lessonId,
        user_id: user.id,
        parent_id: parentId,
        content: replyContent.trim(),
      }).select().single();

      if (error) throw error;

      // Send push notification to original commenter (if teacher/admin is replying)
      if (role === "teacher" || role === "admin") {
        try {
          await supabase.functions.invoke("send-comment-notification", {
            body: {
              commentId: newReply.id,
              parentCommentId: parentId,
              lessonId,
              replyAuthorId: user.id,
            },
          });
        } catch (notifyError) {
          console.error("Failed to send notification:", notifyError);
        }
      }

      setReplyContent("");
      setReplyingTo(null);
      toast({
        title: "Reply posted",
        description: "Your reply has been added successfully.",
      });
    } catch (error: any) {
      toast({
        title: "Failed to post reply",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      const { error } = await supabase
        .from("lesson_comments")
        .delete()
        .eq("id", commentId);

      if (error) throw error;

      toast({
        title: "Comment deleted",
        description: "The comment has been removed.",
      });
    } catch (error: any) {
      toast({
        title: "Failed to delete comment",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleMarkAsAnswered = async (commentId: string) => {
    if (!user) return;
    
    try {
      const { error } = await supabase
        .from("lesson_comments")
        .update({
          is_answered: true,
          answered_at: new Date().toISOString(),
          answered_by: profile?.id,
        })
        .eq("id", commentId);

      if (error) throw error;

      // Send email notification to the student
      try {
        await supabase.functions.invoke("send-comment-answered-email", {
          body: {
            commentId,
            answeredById: profile?.id,
          },
        });
      } catch (emailError) {
        console.error("Failed to send email notification:", emailError);
      }

      toast({
        title: "Marked as answered",
        description: "The comment has been marked as answered.",
      });
      
      fetchComments();
    } catch (error: any) {
      toast({
        title: "Failed to mark as answered",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const canDelete = (comment: Comment) => {
    return comment.user_id === user?.id || role === "teacher" || role === "admin";
  };

  // Render a single comment - using inline JSX instead of a component to avoid focus issues
  const renderComment = (comment: Comment, isReply = false) => (
    <div key={comment.id} className={`flex gap-3 ${isReply ? "ml-10 mt-3" : ""}`}>
      <Avatar className="h-8 w-8 flex-shrink-0">
        <AvatarImage src={comment.user?.avatar_url || undefined} />
        <AvatarFallback className="text-xs">
          {getInitials(comment.user?.full_name || "User")}
        </AvatarFallback>
      </Avatar>
      <div className="flex-1 space-y-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">{comment.user?.full_name || "Unknown User"}</span>
          <span className="text-xs text-muted-foreground">
            {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true })}
          </span>
          {comment.is_answered && (
            <Badge variant="outline" className="text-xs gap-1 border-primary/50 text-primary">
              <CheckCheck className="h-3 w-3" />
              Answered
            </Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground">{comment.content}</p>
        <div className="flex items-center gap-2 flex-wrap">
          {!isReply && (role === "teacher" || role === "admin") && (
            <>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs gap-1"
                onClick={() => setReplyingTo(comment.id)}
              >
                <Reply className="h-3 w-3" />
                Reply
              </Button>
              {!comment.is_answered && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs gap-1 text-primary hover:text-primary"
                  onClick={() => handleMarkAsAnswered(comment.id)}
                >
                  <CheckCheck className="h-3 w-3" />
                  Mark as Answered
                </Button>
              )}
            </>
          )}
          {canDelete(comment) && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs gap-1 text-destructive hover:text-destructive"
              onClick={() => handleDeleteComment(comment.id)}
            >
              <Trash2 className="h-3 w-3" />
              Delete
            </Button>
          )}
        </div>

        {/* Reply input */}
        {replyingTo === comment.id && (
          <div className="flex gap-2 mt-2">
            <div className="flex-1 relative">
              <Textarea
                placeholder="Write a reply... (Ctrl+Enter to send)"
                value={replyContent}
                onChange={(e) => setReplyContent(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && replyContent.trim() && !isSubmitting) {
                    e.preventDefault();
                    handleSubmitReply(comment.id);
                  }
                  if (e.key === "Escape") {
                    setReplyingTo(null);
                    setReplyContent("");
                  }
                }}
                className="min-h-[60px] text-sm"
                autoFocus
              />
              <span className="absolute bottom-1 right-2 text-[10px] text-muted-foreground opacity-60">
                Ctrl+Enter • Esc to cancel
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <Button
                size="sm"
                onClick={() => handleSubmitReply(comment.id)}
                disabled={isSubmitting || !replyContent.trim()}
              >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setReplyingTo(null);
                  setReplyContent("");
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        {/* Replies */}
        {comment.replies?.map((reply) => renderComment(reply, true))}
      </div>
    </div>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <MessageSquare className="h-5 w-5" />
          Comments ({comments.reduce((acc, c) => acc + 1 + (c.replies?.length || 0), 0)})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* New comment input */}
        {user && (
          <div className="flex gap-3">
            <Avatar className="h-8 w-8 flex-shrink-0">
              <AvatarImage src={profile?.avatar_url || undefined} />
              <AvatarFallback className="text-xs">
                {getInitials(profile?.full_name || "You")}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 flex gap-2">
              <div className="flex-1 relative">
                <Textarea
                  placeholder="Add a comment or question... (Ctrl+Enter to send)"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && newComment.trim() && !isSubmitting) {
                      e.preventDefault();
                      handleSubmitComment();
                    }
                  }}
                  className="min-h-[60px]"
                />
                <span className="absolute bottom-1 right-2 text-[10px] text-muted-foreground opacity-60">
                  Ctrl+Enter to send
                </span>
              </div>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      onClick={handleSubmitComment}
                      disabled={isSubmitting || !newComment.trim()}
                      className="self-end"
                    >
                      {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Send comment (Ctrl+Enter)</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          </div>
        )}

        {/* Comments list */}
        {isLoading ? (
          <div className="text-center py-4 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
            Loading comments...
          </div>
        ) : comments.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <MessageSquare className="h-10 w-10 mx-auto mb-2 opacity-50" />
            <p>No comments yet. Be the first to comment!</p>
          </div>
        ) : (
          <div className="space-y-4">
            {comments.map((comment) => renderComment(comment))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
