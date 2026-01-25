import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Send, Paperclip, Plus, Users, UsersRound, Settings, UserPlus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { MessageReactions } from "./MessageReactions";
import { MessagePinButton } from "./MessagePinButton";
import { PinnedMessagesPanel } from "./PinnedMessagesPanel";
import { ChatSearchPanel } from "./ChatSearchPanel";
import { MessageDeleteButton } from "./MessageDeleteButton";

interface GroupMessagesProps {
  currentUserId: string;
  currentUserName: string;
  userRole: "admin" | "teacher";
}

interface Group {
  id: string;
  name: string;
  description: string | null;
  group_type: string;
  created_by: string;
  member_count?: number;
}

interface GroupMessage {
  id: string;
  group_id: string;
  sender_id: string;
  content: string | null;
  file_url: string | null;
  file_name: string | null;
  file_type: string | null;
  created_at: string;
  sender?: {
    full_name: string;
    avatar_url: string | null;
  };
}

interface UserOption {
  id: string;
  full_name: string;
  avatar_url: string | null;
  role: string;
  selected: boolean;
}

export function GroupMessages({ currentUserId, currentUserName, userRole }: GroupMessagesProps) {
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [newMessage, setNewMessage] = useState("");
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [addMembersDialogOpen, setAddMembersDialogOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupDescription, setNewGroupDescription] = useState("");
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [showChatSearch, setShowChatSearch] = useState(false);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messageRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const queryClient = useQueryClient();

  // Navigate to a specific message
  const navigateToMessage = useCallback((messageId: string) => {
    const messageElement = messageRefs.current.get(messageId);
    if (messageElement) {
      messageElement.scrollIntoView({ behavior: "smooth", block: "center" });
      setHighlightedMessageId(messageId);
      setTimeout(() => setHighlightedMessageId(null), 2000);
    }
  }, []);

  // Fetch groups
  const { data: groups = [], isLoading: groupsLoading } = useQuery({
    queryKey: ["message-groups", currentUserId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("message_groups")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Get member counts
      const groupsWithCounts = await Promise.all(
        (data || []).map(async (group) => {
          const { count } = await supabase
            .from("group_members")
            .select("*", { count: "exact", head: true })
            .eq("group_id", group.id);

          return { ...group, member_count: count || 0 };
        })
      );

      return groupsWithCounts as Group[];
    },
  });

  // Fetch users for adding to groups
  const { data: allUsers = [] } = useQuery({
    queryKey: ["all-users-for-groups"],
    queryFn: async () => {
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url, user_id");

      if (profilesError) throw profilesError;

      const { data: roles, error: rolesError } = await supabase
        .from("user_roles")
        .select("user_id, role");

      if (rolesError) throw rolesError;

      const roleMap = new Map(roles?.map(r => [r.user_id, r.role]) || []);

      return profiles?.map(p => ({
        id: p.id,
        full_name: p.full_name,
        avatar_url: p.avatar_url,
        role: roleMap.get(p.user_id) || "student",
        selected: false,
      })) || [];
    },
  });

  // Fetch group messages
  const { data: messages = [] } = useQuery({
    queryKey: ["group-messages", selectedGroup?.id],
    queryFn: async () => {
      if (!selectedGroup) return [];

      const { data, error } = await supabase
        .from("group_messages")
        .select("*")
        .eq("group_id", selectedGroup.id)
        .order("created_at", { ascending: true });

      if (error) throw error;

      // Fetch sender info
      const senderIds = [...new Set(data?.map(m => m.sender_id) || [])];
      const { data: senders } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url")
        .in("id", senderIds);

      const senderMap = new Map(senders?.map(s => [s.id, s]) || []);

      return (data || []).map(msg => ({
        ...msg,
        sender: senderMap.get(msg.sender_id),
      })) as GroupMessage[];
    },
    enabled: !!selectedGroup,
  });

  // Subscribe to new messages
  useEffect(() => {
    if (!selectedGroup) return;

    const channel = supabase
      .channel(`group-messages-${selectedGroup.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "group_messages",
          filter: `group_id=eq.${selectedGroup.id}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["group-messages", selectedGroup.id] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedGroup, queryClient]);

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Create group mutation
  const createGroup = useMutation({
    mutationFn: async () => {
      // Create the group
      const { data: group, error: groupError } = await supabase
        .from("message_groups")
        .insert({
          name: newGroupName,
          description: newGroupDescription || null,
          created_by: currentUserId,
          group_type: "custom",
        })
        .select()
        .single();

      if (groupError) throw groupError;

      // Add creator as admin
      await supabase.from("group_members").insert({
        group_id: group.id,
        user_id: currentUserId,
        role: "admin",
      });

      // Add selected members
      if (selectedUsers.length > 0) {
        await supabase.from("group_members").insert(
          selectedUsers.map(userId => ({
            group_id: group.id,
            user_id: userId,
            role: "member",
          }))
        );
      }

      return group;
    },
    onSuccess: () => {
      toast.success("Group created successfully");
      setCreateDialogOpen(false);
      setNewGroupName("");
      setNewGroupDescription("");
      setSelectedUsers([]);
      queryClient.invalidateQueries({ queryKey: ["message-groups"] });
    },
    onError: (error) => {
      toast.error("Failed to create group");
      console.error(error);
    },
  });

  // Send message mutation
  const sendMessage = useMutation({
    mutationFn: async ({ content, fileUrl, fileName, fileType }: { 
      content?: string; 
      fileUrl?: string; 
      fileName?: string; 
      fileType?: string 
    }) => {
      if (!selectedGroup) throw new Error("No group selected");

      const { error } = await supabase.from("group_messages").insert({
        group_id: selectedGroup.id,
        sender_id: currentUserId,
        content: content || null,
        file_url: fileUrl || null,
        file_name: fileName || null,
        file_type: fileType || null,
      });

      if (error) throw error;
    },
    onSuccess: () => {
      setNewMessage("");
      queryClient.invalidateQueries({ queryKey: ["group-messages"] });
    },
    onError: (error) => {
      toast.error("Failed to send message");
      console.error(error);
    },
  });

  // Add members mutation
  const addMembers = useMutation({
    mutationFn: async () => {
      if (!selectedGroup || selectedUsers.length === 0) return;

      const { error } = await supabase.from("group_members").insert(
        selectedUsers.map(userId => ({
          group_id: selectedGroup.id,
          user_id: userId,
          role: "member",
        }))
      );

      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Members added successfully");
      setAddMembersDialogOpen(false);
      setSelectedUsers([]);
      queryClient.invalidateQueries({ queryKey: ["message-groups"] });
    },
    onError: (error) => {
      toast.error("Failed to add members");
      console.error(error);
    },
  });

  const handleSendMessage = () => {
    if (newMessage.trim()) {
      sendMessage.mutate({ content: newMessage.trim() });
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedGroup) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error("File size must be less than 10MB");
      return;
    }

    try {
      const fileName = `groups/${selectedGroup.id}/${Date.now()}_${file.name}`;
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

  const toggleUserSelection = (userId: string) => {
    setSelectedUsers(prev =>
      prev.includes(userId)
        ? prev.filter(id => id !== userId)
        : [...prev, userId]
    );
  };

  const renderFileAttachment = (msg: GroupMessage) => {
    if (!msg.file_url) return null;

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
      {/* Groups List */}
      <Card className="md:col-span-1">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <UsersRound className="h-5 w-5" />
              Groups
            </CardTitle>
            <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm" variant="outline">
                  <Plus className="h-4 w-4 mr-1" />
                  New
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Create New Group</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="group-name">Group Name</Label>
                    <Input
                      id="group-name"
                      value={newGroupName}
                      onChange={(e) => setNewGroupName(e.target.value)}
                      placeholder="Enter group name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="group-description">Description (optional)</Label>
                    <Textarea
                      id="group-description"
                      value={newGroupDescription}
                      onChange={(e) => setNewGroupDescription(e.target.value)}
                      placeholder="Enter group description"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Add Members</Label>
                    <ScrollArea className="h-48 border rounded-md p-2">
                      {allUsers.filter(u => u.id !== currentUserId).map((user) => (
                        <div
                          key={user.id}
                          className="flex items-center gap-3 p-2 hover:bg-muted rounded-md cursor-pointer"
                          onClick={() => toggleUserSelection(user.id)}
                        >
                          <Checkbox
                            checked={selectedUsers.includes(user.id)}
                            onCheckedChange={() => toggleUserSelection(user.id)}
                          />
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={user.avatar_url || undefined} />
                            <AvatarFallback>
                              {user.full_name.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1">
                            <p className="text-sm font-medium">{user.full_name}</p>
                            <p className="text-xs text-muted-foreground capitalize">{user.role}</p>
                          </div>
                        </div>
                      ))}
                    </ScrollArea>
                  </div>
                </div>
                <DialogFooter>
                  <Button
                    onClick={() => createGroup.mutate()}
                    disabled={!newGroupName.trim() || createGroup.isPending}
                  >
                    Create Group
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="h-[300px] md:h-[500px]">
            {groupsLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
              </div>
            ) : groups.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No groups yet. Create one!
              </div>
            ) : (
              groups.map((group) => (
                <button
                  key={group.id}
                  onClick={() => setSelectedGroup(group)}
                  className={cn(
                    "w-full flex items-center gap-3 p-3 hover:bg-muted/50 transition-colors text-left",
                    selectedGroup?.id === group.id && "bg-muted"
                  )}
                >
                  <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <Users className="h-5 w-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{group.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {group.member_count} members
                    </p>
                  </div>
                </button>
              ))
            )}
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Chat Area */}
      <Card className="md:col-span-2 flex flex-col">
        {selectedGroup ? (
          <>
            <CardHeader className="border-b py-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <Users className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-base">{selectedGroup.name}</CardTitle>
                    <p className="text-xs text-muted-foreground">
                      {selectedGroup.member_count} members
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setShowChatSearch(true)}
                    title="Search in conversation"
                  >
                    <Search className="h-4 w-4" />
                  </Button>
                  <Dialog open={addMembersDialogOpen} onOpenChange={setAddMembersDialogOpen}>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="sm">
                        <UserPlus className="h-4 w-4 mr-1" />
                        Add
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Add Members</DialogTitle>
                      </DialogHeader>
                      <ScrollArea className="h-64">
                        {allUsers.filter(u => u.id !== currentUserId).map((user) => (
                          <div
                            key={user.id}
                            className="flex items-center gap-3 p-2 hover:bg-muted rounded-md cursor-pointer"
                            onClick={() => toggleUserSelection(user.id)}
                          >
                            <Checkbox
                              checked={selectedUsers.includes(user.id)}
                              onCheckedChange={() => toggleUserSelection(user.id)}
                            />
                            <Avatar className="h-8 w-8">
                              <AvatarImage src={user.avatar_url || undefined} />
                              <AvatarFallback>
                                {user.full_name.charAt(0).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="text-sm font-medium">{user.full_name}</p>
                              <p className="text-xs text-muted-foreground capitalize">{user.role}</p>
                            </div>
                          </div>
                        ))}
                      </ScrollArea>
                      <DialogFooter>
                        <Button
                          onClick={() => addMembers.mutate()}
                          disabled={selectedUsers.length === 0 || addMembers.isPending}
                        >
                          Add Selected
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
              </div>
            </CardHeader>
            {/* Pinned Messages Panel */}
            <PinnedMessagesPanel
              conversationId={selectedGroup.id}
              messageType="group"
              onNavigateToMessage={navigateToMessage}
              currentUserId={currentUserId}
            />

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
                        {!isOwn && msg.sender && (
                          <div className="flex items-center gap-2 mb-1">
                            <Avatar className="h-5 w-5">
                              <AvatarImage src={msg.sender.avatar_url || undefined} />
                              <AvatarFallback className="text-xs">
                                {msg.sender.full_name.charAt(0).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <span className="text-xs text-muted-foreground">
                              {msg.sender.full_name}
                            </span>
                          </div>
                        )}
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
                        <div className="flex items-center gap-1">
                          <MessageReactions
                            messageId={msg.id}
                            messageType="group"
                            currentUserId={currentUserId}
                            isOwnMessage={isOwn}
                          />
                          <MessagePinButton
                            messageId={msg.id}
                            messageType="group"
                            conversationId={selectedGroup.id}
                            currentUserId={currentUserId}
                          />
                          <MessageDeleteButton
                            messageId={msg.id}
                            messageType="group"
                            isOwnMessage={isOwn}
                          />
                        </div>
                        <span className="text-xs text-muted-foreground mt-1">
                          {format(new Date(msg.created_at), "h:mm a")}
                        </span>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>
              </ScrollArea>
              <div className="p-3 border-t">
                <div className="flex gap-2">
                  <input
                    type="file"
                    id="group-file-upload"
                    className="hidden"
                    onChange={handleFileUpload}
                  />
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => document.getElementById("group-file-upload")?.click()}
                  >
                    <Paperclip className="h-4 w-4" />
                  </Button>
                  <Input
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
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
            Select a group to start messaging
          </div>
        )}
      </Card>
    </div>
  );
}
