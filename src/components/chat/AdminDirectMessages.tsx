import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Send, Paperclip, Search, Users, GraduationCap, UserCog, Shield, Forward, Mic, Play, Pause, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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

interface AdminDirectMessagesProps {
  currentUserId: string;
  currentUserName: string;
}

interface Contact {
  id: string;
  full_name: string;
  avatar_url: string | null;
  roll_number: string | null;
  email: string | null;
  role: string;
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

export function AdminDirectMessages({ currentUserId, currentUserName }: AdminDirectMessagesProps) {
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [newMessage, setNewMessage] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [contactType, setContactType] = useState<"all" | "students" | "teachers">("all");
  const [forwardMessage, setForwardMessage] = useState<Message | null>(null);
  const [showChatSearch, setShowChatSearch] = useState(false);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messageRefs = useRef<Map<string, HTMLDivElement>>(new Map());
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

  // Fetch all users (students and teachers) - get ALL profiles first without RLS filtering issues
  const { data: contacts = [], isLoading: contactsLoading } = useQuery({
    queryKey: ["admin-contacts", contactType],
    queryFn: async () => {
      // Get all profiles - the RLS allows anyone to view profiles
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url, roll_number, email, user_id")
        .order("full_name");

      if (profilesError) {
        console.error("Error fetching profiles:", profilesError);
        throw profilesError;
      }

      // Get all roles - RLS allows anyone to view user_roles
      const { data: roles, error: rolesError } = await supabase
        .from("user_roles")
        .select("user_id, role");

      if (rolesError) {
        console.error("Error fetching roles:", rolesError);
        throw rolesError;
      }

      const roleMap = new Map(roles?.map(r => [r.user_id, r.role]) || []);

      // Filter out current user and map roles
      const contactsWithRoles = (profiles || [])
        .filter(p => p.id !== currentUserId) // Exclude self
        .map(p => ({
          ...p,
          role: roleMap.get(p.user_id) || "student" // Default to student if no role found
        }))
        .filter(p => {
          // Filter based on contactType
          if (contactType === "students") return p.role === "student";
          if (contactType === "teachers") return p.role === "teacher";
          // For "all", show students and teachers (not other admins)
          return p.role === "student" || p.role === "teacher";
        });

      console.log("Admin contacts loaded:", contactsWithRoles.length);
      return contactsWithRoles as Contact[];
    },
  });

  // Fetch unread counts
  const { data: unreadCounts = {} } = useQuery({
    queryKey: ["admin-dm-unread-counts", currentUserId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("direct_messages")
        .select("sender_id")
        .eq("receiver_id", currentUserId)
        .eq("is_read", false);

      if (error) throw error;

      const counts: Record<string, number> = {};
      data?.forEach((msg) => {
        counts[msg.sender_id] = (counts[msg.sender_id] || 0) + 1;
      });
      return counts;
    },
    refetchInterval: 10000,
  });

  // Fetch messages for selected contact
  const { data: messages = [] } = useQuery({
    queryKey: ["admin-dm-messages", currentUserId, selectedContact?.id],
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
        (m) => m.sender_id === selectedContact.id && !m.is_read
      );

      if (unreadMessages.length > 0) {
        supabase
          .from("direct_messages")
          .update({ is_read: true, read_at: new Date().toISOString() })
          .eq("sender_id", selectedContact.id)
          .eq("receiver_id", currentUserId)
          .then(() => {
            queryClient.invalidateQueries({ queryKey: ["admin-dm-unread-counts"] });
            queryClient.invalidateQueries({ queryKey: ["admin-dm-messages"] });
          });
      }
    }
  }, [selectedContact, messages, currentUserId, queryClient]);

  // Subscribe to new messages
  useEffect(() => {
    const channel = supabase
      .channel("admin-dm-changes")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "direct_messages",
          filter: `receiver_id=eq.${currentUserId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["admin-dm-messages"] });
          queryClient.invalidateQueries({ queryKey: ["admin-dm-unread-counts"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUserId, queryClient]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Send message mutation
  const sendMessage = useMutation({
    mutationFn: async ({ content, fileUrl, fileName, fileType }: { 
      content?: string; 
      fileUrl?: string; 
      fileName?: string; 
      fileType?: string 
    }) => {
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

      // Send push notification
      await supabase.functions.invoke("send-message-notification", {
        body: {
          messageId: crypto.randomUUID(),
          senderId: currentUserId,
          receiverId: selectedContact.id,
          messagePreview: content || "Sent an attachment",
        },
      });
    },
    onSuccess: () => {
      setNewMessage("");
      queryClient.invalidateQueries({ queryKey: ["admin-dm-messages"] });
    },
    onError: (error) => {
      toast.error("Failed to send message");
      console.error(error);
    },
  });

  const handleSendMessage = () => {
    if (newMessage.trim()) {
      clearTyping();
      sendMessage.mutate({ content: newMessage.trim() });
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedContact) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error("File size must be less than 10MB");
      return;
    }

    try {
      const fileName = `${currentUserId}/${Date.now()}_${file.name}`;
      const { error: uploadError } = await supabase.storage
        .from("chat-attachments")
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("chat-attachments")
        .getPublicUrl(fileName);

      sendMessage.mutate({
        fileUrl: publicUrl,
        fileName: file.name,
        fileType: file.type,
      });
    } catch (error) {
      toast.error("Failed to upload file");
      console.error(error);
    }
  };

  // Handle voice message upload
  const handleVoiceMessage = async (audioBlob: Blob, duration: number) => {
    if (!selectedContact) return;

    try {
      const fileName = `${currentUserId}/${Date.now()}_voice.webm`;
      const { error: uploadError } = await supabase.storage
        .from("chat-attachments")
        .upload(fileName, audioBlob);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("chat-attachments")
        .getPublicUrl(fileName);

      sendMessage.mutate({
        content: `🎤 Voice message (${Math.floor(duration / 60)}:${(duration % 60).toString().padStart(2, "0")})`,
        fileUrl: publicUrl,
        fileName: `voice_message_${duration}s.webm`,
        fileType: "audio/webm",
      });
    } catch (error) {
      toast.error("Failed to send voice message");
      console.error(error);
    }
  };
  const filteredContacts = contacts.filter((contact) =>
    contact.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    contact.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    contact.roll_number?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const contactsWithUnread = filteredContacts.map((contact) => ({
    ...contact,
    unread_count: unreadCounts[contact.id] || 0,
  }));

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
    if (msg.file_type?.startsWith("image/")) {
      return (
        <img
          src={msg.file_url}
          alt={msg.file_name || "Image"}
          className="max-w-xs rounded-lg cursor-pointer"
          onClick={() => window.open(msg.file_url!, "_blank")}
        />
      );
    }

    // Other files
    return (
      <a
        href={msg.file_url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-2 p-2 bg-muted rounded-lg hover:bg-muted/80"
      >
        <Paperclip className="h-4 w-4" />
        <span className="text-sm truncate max-w-[200px]">{msg.file_name}</span>
      </a>
    );
  };

  return (
    <div className="flex flex-col md:grid md:grid-cols-3 gap-4 h-auto md:h-[600px]">
      {/* Contacts List */}
      <Card className="md:col-span-1">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Users className="h-5 w-5" />
            Contacts
          </CardTitle>
          <div className="relative mt-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search contacts..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <Tabs value={contactType} onValueChange={(v) => setContactType(v as any)} className="mt-2">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="all" className="text-xs">All</TabsTrigger>
              <TabsTrigger value="students" className="text-xs">Students</TabsTrigger>
              <TabsTrigger value="teachers" className="text-xs">Teachers</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="h-[300px] md:h-[420px]">
            {contactsLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
              </div>
            ) : contactsWithUnread.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No contacts found
              </div>
            ) : (
              contactsWithUnread.map((contact) => (
                <button
                  key={contact.id}
                  onClick={() => setSelectedContact(contact)}
                  className={cn(
                    "w-full flex items-center gap-3 p-3 hover:bg-muted/50 transition-colors text-left",
                    selectedContact?.id === contact.id && "bg-muted"
                  )}
                >
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={contact.avatar_url || undefined} />
                    <AvatarFallback>
                      {contact.full_name.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium truncate">{contact.full_name}</p>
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
                    <p className="text-xs text-muted-foreground truncate">
                      {contact.roll_number || contact.email}
                    </p>
                  </div>
                  {contact.unread_count > 0 && (
                    <Badge variant="destructive" className="ml-auto">
                      {contact.unread_count}
                    </Badge>
                  )}
                </button>
              ))
            )}
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Chat Area */}
      <Card className="md:col-span-2 flex flex-col">
        {selectedContact ? (
          <>
            <CardHeader className="border-b py-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={selectedContact.avatar_url || undefined} />
                    <AvatarFallback>
                      {selectedContact.full_name.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <CardTitle className="text-base flex items-center gap-2">
                      {selectedContact.full_name}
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
                    </CardTitle>
                    <p className="text-xs text-muted-foreground">
                      {selectedContact.roll_number || selectedContact.email}
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowChatSearch(true)}
                  title="Search in conversation"
                >
                  <Search className="w-4 h-4" />
                </Button>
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

            <CardContent className="flex-1 p-0 flex flex-col relative">
              {/* Chat Search Panel */}
              <ChatSearchPanel
                messages={messages}
                isOpen={showChatSearch}
                onClose={() => setShowChatSearch(false)}
                onNavigateToMessage={navigateToMessage}
              />

              <ScrollArea className="flex-1 p-4">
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
                        className={cn(
                          "flex flex-col max-w-[70%] group transition-all duration-300",
                          isOwn ? "ml-auto items-end" : "mr-auto items-start",
                          isHighlighted && "bg-yellow-100 dark:bg-yellow-900/30 -mx-2 px-2 py-1 rounded-lg"
                        )}
                      >
                        <div
                          className={cn(
                            "rounded-lg px-3 py-2",
                            isOwn
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted"
                          )}
                        >
                          {msg.content && (
                            <p className="text-sm whitespace-pre-wrap break-words">
                              {msg.content}
                            </p>
                          )}
                          {renderFileAttachment(msg)}
                        </div>
                        <div className={cn("flex items-center gap-1", isOwn ? "flex-row-reverse" : "")}>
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
                        <div className="flex items-center gap-1 mt-1">
                          <span className="text-xs text-muted-foreground">
                            {format(new Date(msg.created_at), "h:mm a")}
                          </span>
                          {isOwn && (
                            <ReadReceipt
                              isRead={msg.is_read}
                              readAt={msg.read_at}
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>
              </ScrollArea>
              {selectedContact && (
                <TypingIndicator
                  conversationWithId={selectedContact.id}
                  currentUserId={currentUserId}
                />
              )}
              <div className="p-3 border-t">
                <div className="flex gap-2">
                  <input
                    type="file"
                    id="admin-file-upload"
                    className="hidden"
                    onChange={handleFileUpload}
                  />
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => document.getElementById("admin-file-upload")?.click()}
                  >
                    <Paperclip className="h-4 w-4" />
                  </Button>
                  <VoiceMessageRecorder
                    onSendVoiceMessage={handleVoiceMessage}
                    disabled={sendMessage.isPending}
                  />
                  <Input
                    value={newMessage}
                    onChange={(e) => {
                      setNewMessage(e.target.value);
                      handleTyping();
                    }}
                    placeholder="Type a message..."
                    onKeyPress={(e) => e.key === "Enter" && handleSendMessage()}
                    className="flex-1"
                  />
                  <Button onClick={handleSendMessage} disabled={!newMessage.trim()}>
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-muted-foreground">
            Select a contact to start messaging
          </div>
        )}
      </Card>

      <MessageForwardModal
        isOpen={!!forwardMessage}
        onClose={() => setForwardMessage(null)}
        messageContent={forwardMessage?.content || null}
        messageFileUrl={forwardMessage?.file_url}
        messageFileName={forwardMessage?.file_name}
        messageFileType={forwardMessage?.file_type}
        currentUserId={currentUserId}
        currentUserName={currentUserName}
        contacts={contacts.map(c => ({ ...c, role: c.role as "admin" | "teacher" | "student" | undefined }))}
        userRole="admin"
      />
    </div>
  );
}
