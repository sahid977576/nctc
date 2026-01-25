import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Send, MessageCircle, ArrowLeft, Users, Search, Paperclip, X, Image, File, Video, Phone, Clock, Shield, GraduationCap, Forward, UserCog, Mic, Play, Pause } from "lucide-react";
import { format, isToday, isYesterday } from "date-fns";
import { generateSecureRoomName } from "@/components/live-class/JitsiMeeting";
import VideoCallModal from "./VideoCallModal";
import CallHistory from "./CallHistory";
import DeviceTestModal from "./DeviceTestModal";
import { MessageReactions } from "./MessageReactions";
import { ReadReceipt } from "./ReadReceipt";
import { TypingIndicator } from "./TypingIndicator";
import { useTypingIndicator } from "@/hooks/useTypingIndicator";
import { MessageForwardModal } from "./MessageForwardModal";
import { VoiceMessageRecorder } from "./VoiceMessageRecorder";
import { VoiceMessagePlayer } from "./VoiceMessagePlayer";
import { ChatSearchPanel } from "./ChatSearchPanel";
import { MessagePinButton } from "./MessagePinButton";
import { PinnedMessagesPanel } from "./PinnedMessagesPanel";
import { MessageDeleteButton } from "./MessageDeleteButton";

interface DirectMessagesProps {
  currentUserId: string;
  currentUserName: string;
  userRole: "student" | "teacher";
}

interface Contact {
  id: string;
  full_name: string;
  avatar_url: string | null;
  roll_number: string | null;
  email: string | null;
  role?: "admin" | "teacher" | "student";
  unread_count?: number;
}

interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string | null;
  file_url: string | null;
  file_name: string | null;
  file_type: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

const DirectMessages = ({ currentUserId, currentUserName, userRole }: DirectMessagesProps) => {
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [message, setMessage] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [showCallModal, setShowCallModal] = useState(false);
  const [showDeviceTest, setShowDeviceTest] = useState(false);
  const [pendingCallType, setPendingCallType] = useState<"video" | "audio" | null>(null);
  const [showCallHistory, setShowCallHistory] = useState(false);
  const [forwardMessage, setForwardMessage] = useState<Message | null>(null);
  const [showChatSearch, setShowChatSearch] = useState(false);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const [activeCall, setActiveCall] = useState<{
    id: string;
    roomName: string;
    callType: "video" | "audio";
    isIncoming: boolean;
    contactName: string;
    contactAvatar?: string;
  } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messageRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { handleTyping, clearTyping } = useTypingIndicator(currentUserId, selectedContact?.id || null);

  // Generate conversation ID for pinning (sorted user ids)
  const getConversationId = useCallback(() => {
    if (!selectedContact) return "";
    return [currentUserId, selectedContact.id].sort().join("-");
  }, [currentUserId, selectedContact]);

  // Navigate to a specific message
  const navigateToMessage = useCallback((messageId: string) => {
    const messageElement = messageRefs.current.get(messageId);
    if (messageElement) {
      messageElement.scrollIntoView({ behavior: "smooth", block: "center" });
      setHighlightedMessageId(messageId);
      setTimeout(() => setHighlightedMessageId(null), 2000);
    }
  }, []);

  // Fetch contacts (teachers + admins + same-course students for students, students + admins for teachers)
  const { data: contacts = [], isLoading: contactsLoading } = useQuery({
    queryKey: ["dm-contacts", currentUserId, userRole],
    queryFn: async () => {
      // For students: get teachers from their enrolled courses + all admins + same-course students
      // For teachers: get students from their courses + admins
      if (userRole === "student") {
        // Get all admin user_ids
        const { data: adminRoles } = await supabase
          .from("user_roles")
          .select("user_id")
          .eq("role", "admin");

        const adminUserIds = adminRoles?.map(r => r.user_id) || [];

        // Get admin profiles
        const { data: adminProfiles } = adminUserIds.length > 0 
          ? await supabase
              .from("profiles")
              .select("id, full_name, avatar_url, email")
              .in("user_id", adminUserIds)
          : { data: [] };

        // First get enrollments for this student
        const { data: enrollments, error: enrollError } = await supabase
          .from("enrollments")
          .select("course_id")
          .eq("student_id", currentUserId)
          .eq("status", "active");

        if (enrollError) {
          console.error("Error fetching enrollments:", enrollError);
          return (adminProfiles || []).map(a => ({ ...a, roll_number: null, role: "admin" as const })) as Contact[];
        }

        if (!enrollments || enrollments.length === 0) {
          return (adminProfiles || []).map(a => ({ ...a, roll_number: null, role: "admin" as const })) as Contact[];
        }

        const courseIds = enrollments.map(e => e.course_id);

        // Get courses to find teacher IDs
        const { data: courses, error: courseError } = await supabase
          .from("courses")
          .select("teacher_id")
          .in("id", courseIds)
          .not("teacher_id", "is", null);

        if (courseError) {
          console.error("Error fetching courses:", courseError);
          return (adminProfiles || []).map(a => ({ ...a, roll_number: null, role: "admin" as const })) as Contact[];
        }

        const teacherIds = [...new Set(courses?.map(c => c.teacher_id).filter(Boolean) || [])];

        let teachers: Contact[] = [];
        if (teacherIds.length > 0) {
          const { data: teacherProfiles } = await supabase
            .from("profiles")
            .select("id, full_name, avatar_url, email")
            .in("id", teacherIds);

          teachers = (teacherProfiles || []).map(t => ({ ...t, roll_number: null, role: "teacher" as const })) as Contact[];
        }

        // Get same-course students (students enrolled in the same courses)
        const { data: sameCoursEnrollments } = await supabase
          .from("enrollments")
          .select("student_id")
          .in("course_id", courseIds)
          .eq("status", "active")
          .neq("student_id", currentUserId);

        const sameStudentIds = [...new Set(sameCoursEnrollments?.map(e => e.student_id) || [])];

        let sameCourseStudents: Contact[] = [];
        if (sameStudentIds.length > 0) {
          const { data: studentProfiles } = await supabase
            .from("profiles")
            .select("id, full_name, avatar_url, roll_number, email")
            .in("id", sameStudentIds);

          sameCourseStudents = (studentProfiles || []).map(s => ({ ...s, role: "student" as const })) as Contact[];
        }

        // Combine teachers, admins, and same-course students, remove duplicates
        const allContacts = [
          ...teachers, 
          ...(adminProfiles || []).map(a => ({ ...a, roll_number: null, role: "admin" as const })),
          ...sameCourseStudents
        ];
        const uniqueContacts = allContacts.filter((contact, index, self) =>
          index === self.findIndex(c => c.id === contact.id)
        );

        return uniqueContacts as Contact[];
      } else {
        // For teachers: get students from their courses + admins
        
        // Get all admin user_ids
        const { data: adminRoles } = await supabase
          .from("user_roles")
          .select("user_id")
          .eq("role", "admin");

        const adminUserIds = adminRoles?.map(r => r.user_id) || [];

        // Get admin profiles
        const { data: adminProfiles } = adminUserIds.length > 0 
          ? await supabase
              .from("profiles")
              .select("id, full_name, avatar_url, email")
              .in("user_id", adminUserIds)
          : { data: [] };

        const adminContacts = (adminProfiles || []).map(a => ({ ...a, roll_number: null, role: "admin" as const })) as Contact[];

        // Get courses they teach
        const { data: courses, error: courseError } = await supabase
          .from("courses")
          .select("id")
          .eq("teacher_id", currentUserId);

        if (courseError) {
          console.error("Error fetching courses:", courseError);
          return adminContacts;
        }

        const courseIds = courses?.map((c) => c.id) || [];
        if (courseIds.length === 0) return adminContacts;

        // Get enrollments for those courses
        const { data: enrollments, error: enrollError } = await supabase
          .from("enrollments")
          .select("student_id")
          .in("course_id", courseIds)
          .eq("status", "active");

        if (enrollError) {
          console.error("Error fetching enrollments:", enrollError);
          return adminContacts;
        }

        const studentIds = [...new Set(enrollments?.map(e => e.student_id) || [])];
        
        let students: Contact[] = [];
        if (studentIds.length > 0) {
          // Get student profiles
          const { data: studentProfiles } = await supabase
            .from("profiles")
            .select("id, full_name, avatar_url, roll_number, email")
            .in("id", studentIds);

          students = (studentProfiles || []).map(s => ({ ...s, role: "student" as const })) as Contact[];
        }

        // Combine students and admins
        const allContacts = [...students, ...adminContacts];
        const uniqueContacts = allContacts.filter((contact, index, self) =>
          index === self.findIndex(c => c.id === contact.id)
        );

        return uniqueContacts;
      }
    },
  });

  // Fetch unread counts
  const { data: unreadCounts = {} } = useQuery({
    queryKey: ["dm-unread-counts", currentUserId],
    queryFn: async () => {
      const { data } = await supabase
        .from("direct_messages")
        .select("sender_id")
        .eq("receiver_id", currentUserId)
        .eq("is_read", false);

      const counts: Record<string, number> = {};
      data?.forEach((msg) => {
        counts[msg.sender_id] = (counts[msg.sender_id] || 0) + 1;
      });
      return counts;
    },
    refetchInterval: 10000,
  });

  // Fetch messages for selected contact
  const { data: messages = [], isLoading: messagesLoading } = useQuery({
    queryKey: ["dm-messages", currentUserId, selectedContact?.id],
    queryFn: async () => {
      if (!selectedContact) return [];

      const { data, error } = await supabase
        .from("direct_messages")
        .select("*")
        .or(
          `and(sender_id.eq.${currentUserId},receiver_id.eq.${selectedContact.id}),and(sender_id.eq.${selectedContact.id},receiver_id.eq.${currentUserId})`
        )
        .order("created_at", { ascending: true });

      if (error) throw error;
      return data as Message[];
    },
    enabled: !!selectedContact,
  });

  // Mark messages as read
  useEffect(() => {
    if (selectedContact && messages.length > 0) {
      const unreadMessages = messages.filter(
        (m) => m.receiver_id === currentUserId && !m.is_read
      );
      if (unreadMessages.length > 0) {
        supabase
          .from("direct_messages")
          .update({ is_read: true, read_at: new Date().toISOString() })
          .eq("receiver_id", currentUserId)
          .eq("sender_id", selectedContact.id)
          .eq("is_read", false)
          .then(() => {
            queryClient.invalidateQueries({ queryKey: ["dm-unread-counts"] });
            queryClient.invalidateQueries({ queryKey: ["dm-messages"] });
          });
      }
    }
  }, [selectedContact, messages, currentUserId, queryClient]);

  // Real-time subscription for new messages
  useEffect(() => {
    const channel = supabase
      .channel("dm-updates")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "direct_messages",
          filter: `receiver_id=eq.${currentUserId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["dm-messages"] });
          queryClient.invalidateQueries({ queryKey: ["dm-unread-counts"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUserId, queryClient]);

  // Scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Send message mutation
  const sendMessage = useMutation({
    mutationFn: async ({ content, fileUrl, fileName, fileType }: { content?: string; fileUrl?: string; fileName?: string; fileType?: string }) => {
      if (!selectedContact) throw new Error("No contact selected");
      
      const { error } = await supabase.from("direct_messages").insert({
        sender_id: currentUserId,
        receiver_id: selectedContact.id,
        content: content || null,
        file_url: fileUrl || null,
        file_name: fileName || null,
        file_type: fileType || null,
      });
      if (error) throw error;

      // Send push notification to receiver
      try {
        // Get receiver's auth user_id from their profile
        const { data: receiverProfile } = await supabase
          .from("profiles")
          .select("user_id")
          .eq("id", selectedContact.id)
          .single();

        if (receiverProfile?.user_id) {
          await supabase.functions.invoke("send-push-notification", {
            body: {
              userId: receiverProfile.user_id,
              title: `New message from ${currentUserName}`,
              body: content || "Sent an attachment",
              url: userRole === "student" ? "/student/messages" : "/teacher/messages",
              tag: `dm-${currentUserId}`,
            },
          });
        }
      } catch (pushError) {
        console.error("Failed to send push notification:", pushError);
      }
    },
    onSuccess: () => {
      setMessage("");
      queryClient.invalidateQueries({ queryKey: ["dm-messages"] });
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
    clearTyping();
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
    if (!file || !selectedContact) return;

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
      const filePath = `${currentUserId}/${Date.now()}.${fileExt}`;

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

  // Handle voice message upload
  const handleVoiceMessage = async (audioBlob: Blob, duration: number) => {
    if (!selectedContact) return;

    setIsUploading(true);
    try {
      const filePath = `${currentUserId}/${Date.now()}_voice.webm`;
      const { error: uploadError } = await supabase.storage
        .from("chat-attachments")
        .upload(filePath, audioBlob);

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("chat-attachments")
        .getPublicUrl(filePath);

      await sendMessage.mutateAsync({
        content: `🎤 Voice message (${Math.floor(duration / 60)}:${(duration % 60).toString().padStart(2, "0")})`,
        fileUrl: urlData.publicUrl,
        fileName: `voice_message_${duration}s.webm`,
        fileType: "audio/webm",
      });
    } catch (error: any) {
      toast({
        title: "Voice message failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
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

  // Start device test before call
  const startCallWithTest = (callType: "video" | "audio") => {
    if (!selectedContact) return;
    setPendingCallType(callType);
    setShowDeviceTest(true);
  };

  // Proceed with actual call after device test
  const proceedWithCall = async () => {
    if (!selectedContact || !pendingCallType) return;
    
    setShowDeviceTest(false);
    const callType = pendingCallType;
    setPendingCallType(null);

    const roomName = generateSecureRoomName(`call-${currentUserId}-${selectedContact.id}-${Date.now()}`);
    
    try {
      const { data: call, error } = await supabase
        .from("video_calls")
        .insert({
          caller_id: currentUserId,
          receiver_id: selectedContact.id,
          room_name: roomName,
          call_type: callType,
          status: "ringing",
        })
        .select()
        .single();

      if (error) throw error;

      setActiveCall({
        id: call.id,
        roomName: roomName,
        callType: callType,
        isIncoming: false,
        contactName: selectedContact.full_name,
        contactAvatar: selectedContact.avatar_url || undefined,
      });
      setShowCallModal(true);

      // Update to active since we're the caller
      await supabase
        .from("video_calls")
        .update({ status: "active", started_at: new Date().toISOString() })
        .eq("id", call.id);

      // Send push notification to receiver
      try {
        const { data: receiverProfile } = await supabase
          .from("profiles")
          .select("user_id")
          .eq("id", selectedContact.id)
          .single();

        if (receiverProfile?.user_id) {
          await supabase.functions.invoke("send-push-notification", {
            body: {
              userId: receiverProfile.user_id,
              title: `Incoming ${callType} call`,
              body: `${currentUserName} is calling you`,
              url: userRole === "student" ? "/student/messages" : "/teacher/messages",
              tag: `call-${currentUserId}`,
            },
          });
        }
      } catch (pushError) {
        console.error("Failed to send call notification:", pushError);
      }

      toast({ title: `${callType === "video" ? "Video" : "Audio"} call started` });
    } catch (error: any) {
      toast({
        title: "Call failed",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const cancelDeviceTest = () => {
    setShowDeviceTest(false);
    setPendingCallType(null);
  };

  const handleCallEnded = () => {
    setActiveCall(null);
    setShowCallModal(false);
  };

  // Callback from call history
  const handleCallBack = async (contactId: string, contactName: string, contactAvatar: string | null, callType: "video" | "audio") => {
    setShowCallHistory(false);
    
    const roomName = generateSecureRoomName(`call-${currentUserId}-${contactId}-${Date.now()}`);
    
    try {
      const { data: call, error } = await supabase
        .from("video_calls")
        .insert({
          caller_id: currentUserId,
          receiver_id: contactId,
          room_name: roomName,
          call_type: callType,
          status: "ringing",
        })
        .select()
        .single();

      if (error) throw error;

      setActiveCall({
        id: call.id,
        roomName: roomName,
        callType: callType,
        isIncoming: false,
        contactName: contactName,
        contactAvatar: contactAvatar || undefined,
      });
      setShowCallModal(true);

      // Update to active since we're the caller
      await supabase
        .from("video_calls")
        .update({ status: "active", started_at: new Date().toISOString() })
        .eq("id", call.id);

      // Send push notification to receiver
      try {
        const { data: receiverProfile } = await supabase
          .from("profiles")
          .select("user_id")
          .eq("id", contactId)
          .single();

        if (receiverProfile?.user_id) {
          await supabase.functions.invoke("send-push-notification", {
            body: {
              userId: receiverProfile.user_id,
              title: `Incoming ${callType} call`,
              body: `${currentUserName} is calling you`,
              url: userRole === "student" ? "/student/messages" : "/teacher/messages",
              tag: `call-${currentUserId}`,
            },
          });
        }
      } catch (pushError) {
        console.error("Failed to send call notification:", pushError);
      }

      toast({ title: `${callType === "video" ? "Video" : "Audio"} call started` });
    } catch (error: any) {
      toast({
        title: "Call failed",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const filteredContacts = contacts.filter((c) =>
    c.full_name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalUnread = Object.values(unreadCounts).reduce((a, b) => a + b, 0);

  const renderFileAttachment = (msg: Message) => {
    if (!msg.file_url) return null;

    // Voice message
    if (msg.file_type?.startsWith("audio/")) {
      return (
        <VoiceMessagePlayer
          audioUrl={msg.file_url}
          className="mt-2"
        />
      );
    }

    // Image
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

    // Other files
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

  // Call history view
  if (showCallHistory) {
    return (
      <Card className="h-[500px] flex flex-col">
        <CallHistory
          currentUserId={currentUserId}
          onCallBack={handleCallBack}
          onBack={() => setShowCallHistory(false)}
        />
        <VideoCallModal
          isOpen={showCallModal}
          onClose={() => setShowCallModal(false)}
          callData={activeCall}
          currentUserName={currentUserName}
          onCallEnded={handleCallEnded}
        />
      </Card>
    );
  }

  // Contact list view
  if (!selectedContact) {
    return (
      <Card className="h-[500px] flex flex-col">
        <CardHeader className="pb-3 border-b">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-primary" />
              <CardTitle className="text-lg">Messages</CardTitle>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShowCallHistory(true)}
                title="Call History"
              >
                <Clock className="w-4 h-4" />
              </Button>
              {totalUnread > 0 && (
                <Badge className="bg-destructive">{totalUnread}</Badge>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex-1 flex flex-col p-0 overflow-hidden">
          <div className="p-3 border-b">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder={`Search ${userRole === "student" ? "teachers" : "students"}...`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
          <ScrollArea className="flex-1">
            {contactsLoading ? (
              <div className="flex items-center justify-center h-full">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
              </div>
            ) : filteredContacts.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-muted-foreground p-4">
                <Users className="w-12 h-12 mb-2 opacity-50" />
                <p>No {userRole === "student" ? "teachers" : "students"} found</p>
                <p className="text-sm text-center">
                  {userRole === "student"
                    ? "Enroll in courses to message teachers"
                    : "Students from your courses will appear here"}
                </p>
              </div>
            ) : (
              <div className="p-2 space-y-1">
                {filteredContacts.map((contact) => (
                  <button
                    key={contact.id}
                    onClick={() => setSelectedContact(contact)}
                    className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-muted transition-colors text-left"
                  >
                    <Avatar>
                      <AvatarImage src={contact.avatar_url || undefined} />
                      <AvatarFallback>{getInitials(contact.full_name)}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium truncate">{contact.full_name}</p>
                        {contact.role === "admin" && (
                          <Badge variant="outline" className="text-xs px-1.5 py-0 h-5 border-destructive text-destructive">
                            <Shield className="w-3 h-3 mr-1" />
                            Admin
                          </Badge>
                        )}
                        {contact.role === "teacher" && (
                          <Badge variant="outline" className="text-xs px-1.5 py-0 h-5 border-primary text-primary">
                            <GraduationCap className="w-3 h-3 mr-1" />
                            Teacher
                          </Badge>
                        )}
                        {contact.role === "student" && (
                          <Badge variant="outline" className="text-xs px-1.5 py-0 h-5 border-success text-success">
                            <UserCog className="w-3 h-3 mr-1" />
                            Student
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground truncate">
                        {contact.roll_number || contact.email}
                      </p>
                    </div>
                    {unreadCounts[contact.id] > 0 && (
                      <Badge className="bg-destructive">{unreadCounts[contact.id]}</Badge>
                    )}
                  </button>
                ))}
              </div>
            )}
          </ScrollArea>
        </CardContent>
      </Card>
    );
  }

  // Chat view
  return (
    <>
      <Card className="h-[500px] flex flex-col">
        <CardHeader className="pb-3 border-b">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={() => setSelectedContact(null)}>
                <ArrowLeft className="w-4 h-4" />
              </Button>
              <Avatar>
                <AvatarImage src={selectedContact.avatar_url || undefined} />
                <AvatarFallback>{getInitials(selectedContact.full_name)}</AvatarFallback>
              </Avatar>
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-base">{selectedContact.full_name}</CardTitle>
                  {selectedContact.role === "admin" && (
                    <Badge variant="outline" className="text-xs px-1.5 py-0 h-5 border-destructive text-destructive">
                      <Shield className="w-3 h-3 mr-1" />
                      Admin
                    </Badge>
                  )}
                  {selectedContact.role === "teacher" && (
                    <Badge variant="outline" className="text-xs px-1.5 py-0 h-5 border-primary text-primary">
                      <GraduationCap className="w-3 h-3 mr-1" />
                      Teacher
                    </Badge>
                  )}
                  {selectedContact.role === "student" && (
                    <Badge variant="outline" className="text-xs px-1.5 py-0 h-5 border-success text-success">
                      <UserCog className="w-3 h-3 mr-1" />
                      Student
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  {selectedContact.roll_number || selectedContact.email}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShowChatSearch(true)}
                title="Search in conversation"
              >
                <Search className="w-4 h-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => startCallWithTest("audio")}
                title="Audio Call"
              >
                <Phone className="w-4 h-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => startCallWithTest("video")}
                title="Video Call"
              >
                <Video className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </CardHeader>

        {/* Pinned Messages Panel */}
        {selectedContact && (
          <PinnedMessagesPanel
            conversationId={getConversationId()}
            messageType="direct"
            onNavigateToMessage={navigateToMessage}
            currentUserId={currentUserId}
          />
        )}

      <CardContent className="flex-1 flex flex-col p-0 overflow-hidden relative">
        {/* Chat Search Panel */}
        <ChatSearchPanel
          messages={messages}
          isOpen={showChatSearch}
          onClose={() => setShowChatSearch(false)}
          onNavigateToMessage={navigateToMessage}
        />

        <ScrollArea className="flex-1 p-4" ref={scrollRef}>
          {messagesLoading ? (
            <div className="flex items-center justify-center h-full">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
              <MessageCircle className="w-12 h-12 mb-2 opacity-50" />
              <p>No messages yet</p>
              <p className="text-sm">Start the conversation!</p>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((msg) => {
                const isOwn = msg.sender_id === currentUserId;
                const isHighlighted = highlightedMessageId === msg.id;
                return (
                  <div
                    key={msg.id}
                    ref={(el) => {
                      if (el) messageRefs.current.set(msg.id, el);
                    }}
                    className={`flex ${isOwn ? "justify-end" : "justify-start"} transition-all duration-300 ${
                      isHighlighted ? "bg-yellow-100 dark:bg-yellow-900/30 -mx-2 px-2 py-1 rounded-lg" : ""
                    }`}
                  >
                    <div className={`max-w-[70%] flex flex-col group ${isOwn ? "items-end" : "items-start"}`}>
                      <div
                        className={`rounded-2xl px-4 py-2 relative ${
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
                      <div className={`flex items-center gap-1 ${isOwn ? "flex-row-reverse" : ""}`}>
                        <MessageReactions
                          messageId={msg.id}
                          messageType="direct"
                          currentUserId={currentUserId}
                          isOwnMessage={isOwn}
                        />
                        <MessagePinButton
                          messageId={msg.id}
                          messageType="direct"
                          conversationId={getConversationId()}
                          currentUserId={currentUserId}
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => setForwardMessage(msg)}
                          title="Forward message"
                        >
                          <Forward className="w-3 h-3" />
                        </Button>
                        <MessageDeleteButton
                          messageId={msg.id}
                          messageType="direct"
                          isOwnMessage={isOwn}
                        />
                      </div>
                      <div
                        className={`flex items-center gap-1 text-xs text-muted-foreground mt-1 ${
                          isOwn ? "flex-row-reverse" : ""
                        }`}
                      >
                        <span>{formatMessageDate(msg.created_at)}</span>
                        {isOwn && (
                          <ReadReceipt
                            isRead={msg.is_read}
                            readAt={msg.read_at}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ScrollArea>

        {selectedContact && (
          <TypingIndicator
            conversationWithId={selectedContact.id}
            currentUserId={currentUserId}
          />
        )}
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
              disabled={isUploading}
            >
              <Paperclip className="w-4 h-4" />
            </Button>
            <VoiceMessageRecorder
              onSendVoiceMessage={handleVoiceMessage}
              disabled={sendMessage.isPending || isUploading}
            />
            <Input
              placeholder="Type a message..."
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                handleTyping();
              }}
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
        </div>
      </CardContent>
    </Card>

    <DeviceTestModal
      isOpen={showDeviceTest}
      onClose={cancelDeviceTest}
      onProceed={proceedWithCall}
      callType={pendingCallType || "video"}
      contactName={selectedContact?.full_name || ""}
    />

    <VideoCallModal
      isOpen={showCallModal}
      onClose={() => setShowCallModal(false)}
      callData={activeCall}
      currentUserName={currentUserName}
      onCallEnded={handleCallEnded}
    />

    <MessageForwardModal
      isOpen={!!forwardMessage}
      onClose={() => setForwardMessage(null)}
      messageContent={forwardMessage?.content || null}
      messageFileUrl={forwardMessage?.file_url}
      messageFileName={forwardMessage?.file_name}
      messageFileType={forwardMessage?.file_type}
      currentUserId={currentUserId}
      currentUserName={currentUserName}
      contacts={contacts}
      userRole={userRole}
    />
    </>
  );
};

export default DirectMessages;
