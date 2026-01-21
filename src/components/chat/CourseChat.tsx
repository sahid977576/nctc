import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Send, MessageCircle, Users, Paperclip, File } from "lucide-react";
import { format, isToday, isYesterday } from "date-fns";

interface CourseChatProps {
  courseId: string;
  courseTitle: string;
  currentUserId: string;
  currentUserName: string;
  isTeacher?: boolean;
}

interface Message {
  id: string;
  course_id: string;
  sender_id: string;
  content: string | null;
  file_url: string | null;
  file_name: string | null;
  file_type: string | null;
  created_at: string;
  sender?: {
    id: string;
    full_name: string;
    avatar_url: string | null;
    roll_number: string | null;
  };
}

const CourseChat = ({
  courseId,
  courseTitle,
  currentUserId,
  currentUserName,
  isTeacher = false,
}: CourseChatProps) => {
  const [message, setMessage] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch messages
  const { data: messages = [], isLoading } = useQuery({
    queryKey: ["course-messages", courseId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("course_messages")
        .select("*")
        .eq("course_id", courseId)
        .order("created_at", { ascending: true });

      if (error) throw error;

      const senderIds = [...new Set(data.map((m) => m.sender_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url, roll_number")
        .in("id", senderIds);

      const profileMap = new Map(profiles?.map((p) => [p.id, p]) || []);

      return data.map((m) => ({
        ...m,
        sender: profileMap.get(m.sender_id),
      })) as Message[];
    },
    refetchInterval: 5000,
  });

  // Real-time subscription
  useEffect(() => {
    const channel = supabase
      .channel(`course-messages-${courseId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "course_messages",
          filter: `course_id=eq.${courseId}`,
        },
        async (payload) => {
          const { data: profile } = await supabase
            .from("profiles")
            .select("id, full_name, avatar_url, roll_number")
            .eq("id", payload.new.sender_id)
            .single();

          const newMessage: Message = {
            ...payload.new as any,
            sender: profile,
          };

          queryClient.setQueryData(
            ["course-messages", courseId],
            (old: Message[] = []) => [...old, newMessage]
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [courseId, queryClient]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Send message mutation
  const sendMessage = useMutation({
    mutationFn: async ({ content, fileUrl, fileName, fileType }: { content?: string; fileUrl?: string; fileName?: string; fileType?: string }) => {
      const { error } = await supabase.from("course_messages").insert({
        course_id: courseId,
        sender_id: currentUserId,
        content: content?.trim() || null,
        file_url: fileUrl || null,
        file_name: fileName || null,
        file_type: fileType || null,
      });
      if (error) throw error;

      // Send push notifications to all enrolled students (if teacher) or teacher (if student)
      try {
        if (isTeacher) {
          // Notify all enrolled students
          const { data: enrollments } = await supabase
            .from("enrollments")
            .select("student:student_id(user_id)")
            .eq("course_id", courseId)
            .eq("status", "active");

          const userIds = enrollments
            ?.map((e: any) => e.student?.user_id)
            .filter((id: string | null) => id && id !== currentUserId);

          for (const userId of userIds || []) {
            await supabase.functions.invoke("send-push-notification", {
              body: {
                userId,
                title: `New message in ${courseTitle}`,
                body: content || "Teacher sent an attachment",
                url: `/student/courses/${courseId}`,
                tag: `course-${courseId}`,
              },
            });
          }
        } else {
          // Notify the teacher
          const { data: course } = await supabase
            .from("courses")
            .select("teacher_id")
            .eq("id", courseId)
            .single();

          if (course?.teacher_id) {
            const { data: teacherProfile } = await supabase
              .from("profiles")
              .select("user_id")
              .eq("id", course.teacher_id)
              .single();

            if (teacherProfile?.user_id) {
              await supabase.functions.invoke("send-push-notification", {
                body: {
                  userId: teacherProfile.user_id,
                  title: `New message in ${courseTitle}`,
                  body: `${currentUserName}: ${content || "Sent an attachment"}`,
                  url: `/teacher/courses/${courseId}`,
                  tag: `course-${courseId}`,
                },
              });
            }
          }
        }
      } catch (pushError) {
        console.error("Failed to send push notifications:", pushError);
      }
    },
    onSuccess: () => {
      setMessage("");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to send message. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSend = () => {
    if (!message.trim()) return;
    sendMessage.mutate({ content: message });
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      toast({
        title: "File too large",
        description: "Maximum file size is 10MB",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);
    try {
      const fileExt = file.name.split(".").pop();
      const filePath = `${currentUserId}/${courseId}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("chat-attachments")
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("chat-attachments")
        .getPublicUrl(filePath);

      await sendMessage.mutateAsync({
        fileUrl: urlData.publicUrl,
        fileName: file.name,
        fileType: file.type,
      });
    } catch (error: any) {
      toast({
        title: "Upload failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const formatMessageDate = (dateString: string) => {
    const date = new Date(dateString);
    if (isToday(date)) {
      return format(date, "h:mm a");
    } else if (isYesterday(date)) {
      return `Yesterday ${format(date, "h:mm a")}`;
    }
    return format(date, "MMM d, h:mm a");
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const renderFileAttachment = (msg: Message) => {
    if (!msg.file_url) return null;

    const isImage = msg.file_type?.startsWith("image/");

    if (isImage) {
      return (
        <a href={msg.file_url} target="_blank" rel="noopener noreferrer">
          <img
            src={msg.file_url}
            alt={msg.file_name || "Image"}
            className="max-w-[200px] rounded-lg mt-2"
          />
        </a>
      );
    }

    return (
      <a
        href={msg.file_url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-2 mt-2 p-2 bg-background/50 rounded-lg hover:bg-background/80"
      >
        <File className="w-4 h-4" />
        <span className="text-sm truncate">{msg.file_name}</span>
      </a>
    );
  };

  return (
    <Card className="h-[500px] flex flex-col">
      <CardHeader className="pb-3 border-b">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageCircle className="w-5 h-5 text-primary" />
            <CardTitle className="text-lg">Course Discussion</CardTitle>
          </div>
          <Badge variant="secondary" className="flex items-center gap-1">
            <Users className="w-3 h-3" />
            {courseTitle}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col p-0 overflow-hidden">
        <ScrollArea className="flex-1 p-4" ref={scrollRef}>
          {isLoading ? (
            <div className="flex items-center justify-center h-full text-muted-foreground">
              Loading messages...
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
              <MessageCircle className="w-12 h-12 mb-2 opacity-50" />
              <p>No messages yet</p>
              <p className="text-sm">Be the first to start the conversation!</p>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((msg, index) => {
                const isOwn = msg.sender_id === currentUserId;
                const showAvatar =
                  index === 0 ||
                  messages[index - 1].sender_id !== msg.sender_id;

                return (
                  <div
                    key={msg.id}
                    className={`flex items-end gap-2 ${
                      isOwn ? "flex-row-reverse" : "flex-row"
                    }`}
                  >
                    {showAvatar ? (
                      <Avatar className="w-8 h-8">
                        <AvatarImage src={msg.sender?.avatar_url || undefined} />
                        <AvatarFallback className="text-xs">
                          {getInitials(msg.sender?.full_name || "U")}
                        </AvatarFallback>
                      </Avatar>
                    ) : (
                      <div className="w-8" />
                    )}
                    <div
                      className={`max-w-[70%] ${
                        isOwn ? "items-end" : "items-start"
                      }`}
                    >
                      {showAvatar && (
                        <div
                          className={`text-xs text-muted-foreground mb-1 ${
                            isOwn ? "text-right" : "text-left"
                          }`}
                        >
                          {isOwn ? "You" : msg.sender?.full_name || "Unknown"}
                          {msg.sender?.roll_number && !isOwn && (
                            <span className="ml-1 opacity-70">
                              ({msg.sender.roll_number})
                            </span>
                          )}
                        </div>
                      )}
                      <div
                        className={`rounded-2xl px-4 py-2 ${
                          isOwn
                            ? "bg-primary text-primary-foreground rounded-br-md"
                            : "bg-muted rounded-bl-md"
                        }`}
                      >
                        {msg.content && (
                          <p className="text-sm whitespace-pre-wrap break-words">
                            {msg.content}
                          </p>
                        )}
                        {renderFileAttachment(msg)}
                      </div>
                      <div
                        className={`text-xs text-muted-foreground mt-1 ${
                          isOwn ? "text-right" : "text-left"
                        }`}
                      >
                        {formatMessageDate(msg.created_at)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ScrollArea>

        <div className="p-4 border-t">
          <div className="flex gap-2">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              className="hidden"
              accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
            />
            <Button
              variant="outline"
              size="icon"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading || sendMessage.isPending}
              title="Attach file"
            >
              <Paperclip className="w-4 h-4" />
            </Button>
            <Input
              placeholder="Type a message..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              disabled={sendMessage.isPending || isUploading}
              className="flex-1"
            />
            <Button
              onClick={handleSend}
              disabled={!message.trim() || sendMessage.isPending || isUploading}
              size="icon"
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
          {isUploading && (
            <p className="text-xs text-muted-foreground mt-2">Uploading file...</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default CourseChat;
