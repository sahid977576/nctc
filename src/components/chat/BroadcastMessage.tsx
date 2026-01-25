import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { 
  Megaphone, 
  Users, 
  GraduationCap, 
  UserCog, 
  Send, 
  CheckCircle2,
  AlertCircle,
  Loader2
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

interface BroadcastMessageProps {
  currentUserId: string;
  currentUserName: string;
}

type RecipientType = "all_students" | "all_teachers" | "everyone";

export function BroadcastMessage({ currentUserId, currentUserName }: BroadcastMessageProps) {
  const [message, setMessage] = useState("");
  const [recipientType, setRecipientType] = useState<RecipientType>("all_students");
  const [showConfirmation, setShowConfirmation] = useState(false);
  const queryClient = useQueryClient();

  // Fetch user counts
  const { data: userCounts = { students: 0, teachers: 0 } } = useQuery({
    queryKey: ["user-counts-for-broadcast"],
    queryFn: async () => {
      const { data: roles, error } = await supabase
        .from("user_roles")
        .select("role");

      if (error) throw error;

      const counts = { students: 0, teachers: 0 };
      roles?.forEach((r) => {
        if (r.role === "student") counts.students++;
        if (r.role === "teacher") counts.teachers++;
      });

      return counts;
    },
  });

  // Fetch recent broadcasts (group messages from broadcast groups)
  const { data: recentBroadcasts = [] } = useQuery({
    queryKey: ["recent-broadcasts", currentUserId],
    queryFn: async () => {
      // Get broadcast groups created by this user
      const { data: groups, error: groupsError } = await supabase
        .from("message_groups")
        .select("id, name, group_type")
        .eq("created_by", currentUserId)
        .in("group_type", ["all_students", "all_teachers", "everyone"])
        .order("created_at", { ascending: false })
        .limit(5);

      if (groupsError) throw groupsError;
      if (!groups || groups.length === 0) return [];

      // Get recent messages from these groups
      const groupIds = groups.map((g) => g.id);
      const { data: messages, error: messagesError } = await supabase
        .from("group_messages")
        .select("id, content, created_at, group_id")
        .in("group_id", groupIds)
        .eq("sender_id", currentUserId)
        .order("created_at", { ascending: false })
        .limit(5);

      if (messagesError) throw messagesError;

      const groupMap = new Map(groups.map((g) => [g.id, g]));

      return (messages || []).map((m) => ({
        ...m,
        group: groupMap.get(m.group_id),
      }));
    },
  });

  const getRecipientCount = () => {
    switch (recipientType) {
      case "all_students":
        return userCounts.students;
      case "all_teachers":
        return userCounts.teachers;
      case "everyone":
        return userCounts.students + userCounts.teachers;
    }
  };

  const getRecipientLabel = () => {
    switch (recipientType) {
      case "all_students":
        return "All Students";
      case "all_teachers":
        return "All Teachers";
      case "everyone":
        return "Everyone (Students & Teachers)";
    }
  };

  // Broadcast message mutation
  const broadcastMutation = useMutation({
    mutationFn: async () => {
      // Get users based on recipient type
      const { data: roles, error: rolesError } = await supabase
        .from("user_roles")
        .select("user_id, role");

      if (rolesError) throw rolesError;

      let targetUserIds: string[] = [];
      if (recipientType === "all_students") {
        targetUserIds = roles?.filter((r) => r.role === "student").map((r) => r.user_id) || [];
      } else if (recipientType === "all_teachers") {
        targetUserIds = roles?.filter((r) => r.role === "teacher").map((r) => r.user_id) || [];
      } else {
        targetUserIds = roles?.filter((r) => r.role === "student" || r.role === "teacher").map((r) => r.user_id) || [];
      }

      if (targetUserIds.length === 0) {
        throw new Error("No recipients found");
      }

      // Get profile IDs for these users
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id, user_id")
        .in("user_id", targetUserIds);

      if (profilesError) throw profilesError;

      const profileIds = profiles?.map((p) => p.id) || [];

      // Check if broadcast group already exists
      let groupId: string;
      const groupName = `Broadcast: ${getRecipientLabel()}`;

      const { data: existingGroup } = await supabase
        .from("message_groups")
        .select("id")
        .eq("created_by", currentUserId)
        .eq("group_type", recipientType)
        .maybeSingle();

      if (existingGroup) {
        groupId = existingGroup.id;

        // Update group members to include any new users
        const { data: existingMembers } = await supabase
          .from("group_members")
          .select("user_id")
          .eq("group_id", groupId);

        const existingMemberIds = new Set(existingMembers?.map((m) => m.user_id) || []);
        const newMembers = profileIds.filter((id) => !existingMemberIds.has(id));

        if (newMembers.length > 0) {
          const { error: membersError } = await supabase.from("group_members").insert(
            newMembers.map((userId) => ({
              group_id: groupId,
              user_id: userId,
              role: "member",
            }))
          );
          if (membersError) {
            console.error("Error adding new members:", membersError);
          }
        }
      } else {
        // Create new broadcast group
        const { data: newGroup, error: groupError } = await supabase
          .from("message_groups")
          .insert({
            name: groupName,
            description: `Broadcast messages to ${getRecipientLabel().toLowerCase()}`,
            created_by: currentUserId,
            group_type: recipientType,
          })
          .select()
          .single();

        if (groupError) throw groupError;
        groupId = newGroup.id;

        // Add admin as group admin first
        const { error: adminMemberError } = await supabase.from("group_members").insert({
          group_id: groupId,
          user_id: currentUserId,
          role: "admin",
        });

        if (adminMemberError) {
          console.error("Error adding admin as member:", adminMemberError);
          throw adminMemberError;
        }

        // Add all target users as members (filter out the admin if they're in the list)
        const membersToAdd = profileIds.filter(id => id !== currentUserId);
        if (membersToAdd.length > 0) {
          const { error: membersError } = await supabase.from("group_members").insert(
            membersToAdd.map((userId) => ({
              group_id: groupId,
              user_id: userId,
              role: "member",
            }))
          );
          if (membersError) {
            console.error("Error adding members:", membersError);
          }
        }
      }

      // Send the message
      const { error: messageError } = await supabase.from("group_messages").insert({
        group_id: groupId,
        sender_id: currentUserId,
        content: message,
      });

      if (messageError) throw messageError;

      return { recipientCount: profileIds.length };
    },
    onSuccess: (data) => {
      toast.success(`Message broadcast to ${data.recipientCount} users`);
      setMessage("");
      setShowConfirmation(false);
      queryClient.invalidateQueries({ queryKey: ["recent-broadcasts"] });
      queryClient.invalidateQueries({ queryKey: ["message-groups"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to broadcast message: ${error.message}`);
      console.error("Broadcast error:", error);
    },
  });

  const handleSend = () => {
    if (!message.trim()) {
      toast.error("Please enter a message");
      return;
    }
    if (!showConfirmation) {
      setShowConfirmation(true);
      return;
    }
    broadcastMutation.mutate();
  };

  const getGroupTypeLabel = (type: string) => {
    switch (type) {
      case "all_students":
        return "Students";
      case "all_teachers":
        return "Teachers";
      case "everyone":
        return "Everyone";
      default:
        return type;
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Broadcast Form */}
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Megaphone className="h-5 w-5" />
            Broadcast Message
          </CardTitle>
          <CardDescription>
            Send a message to all students, teachers, or everyone at once
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Recipient Selection */}
          <div className="space-y-3">
            <Label>Select Recipients</Label>
            <RadioGroup
              value={recipientType}
              onValueChange={(value) => {
                setRecipientType(value as RecipientType);
                setShowConfirmation(false);
              }}
              className="grid grid-cols-1 md:grid-cols-3 gap-3"
            >
              <label
                htmlFor="all_students"
                className={`flex items-center gap-3 p-4 border rounded-lg cursor-pointer transition-colors ${
                  recipientType === "all_students" ? "border-primary bg-primary/5" : "hover:bg-muted/50"
                }`}
              >
                <RadioGroupItem value="all_students" id="all_students" />
                <GraduationCap className="h-5 w-5 text-accent-foreground" />
                <div className="flex-1">
                  <p className="font-medium">All Students</p>
                  <p className="text-xs text-muted-foreground">{userCounts.students} students</p>
                </div>
              </label>
              <label
                htmlFor="all_teachers"
                className={`flex items-center gap-3 p-4 border rounded-lg cursor-pointer transition-colors ${
                  recipientType === "all_teachers" ? "border-primary bg-primary/5" : "hover:bg-muted/50"
                }`}
              >
                <RadioGroupItem value="all_teachers" id="all_teachers" />
                <UserCog className="h-5 w-5 text-primary" />
                <div className="flex-1">
                  <p className="font-medium">All Teachers</p>
                  <p className="text-xs text-muted-foreground">{userCounts.teachers} teachers</p>
                </div>
              </label>
              <label
                htmlFor="everyone"
                className={`flex items-center gap-3 p-4 border rounded-lg cursor-pointer transition-colors ${
                  recipientType === "everyone" ? "border-primary bg-primary/5" : "hover:bg-muted/50"
                }`}
              >
                <RadioGroupItem value="everyone" id="everyone" />
                <Users className="h-5 w-5 text-secondary-foreground" />
                <div className="flex-1">
                  <p className="font-medium">Everyone</p>
                  <p className="text-xs text-muted-foreground">
                    {userCounts.students + userCounts.teachers} users
                  </p>
                </div>
              </label>
            </RadioGroup>
          </div>

          {/* Message Input */}
          <div className="space-y-2">
            <Label htmlFor="broadcast-message">Message</Label>
            <Textarea
              id="broadcast-message"
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                setShowConfirmation(false);
              }}
              placeholder="Type your broadcast message here..."
              rows={5}
              className="resize-none"
            />
            <p className="text-xs text-muted-foreground text-right">
              {message.length} characters
            </p>
          </div>

          {/* Confirmation Alert */}
          {showConfirmation && (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="flex items-center justify-between">
                <span>
                  You are about to send this message to <strong>{getRecipientCount()}</strong>{" "}
                  {getRecipientLabel().toLowerCase()}. Are you sure?
                </span>
              </AlertDescription>
            </Alert>
          )}

          {/* Send Button */}
          <div className="flex justify-end gap-3">
            {showConfirmation && (
              <Button variant="outline" onClick={() => setShowConfirmation(false)}>
                Cancel
              </Button>
            )}
            <Button
              onClick={handleSend}
              disabled={!message.trim() || broadcastMutation.isPending}
              className="min-w-[120px]"
            >
              {broadcastMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Sending...
                </>
              ) : showConfirmation ? (
                <>
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                  Confirm Send
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 mr-2" />
                  Send to {getRecipientCount()}
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Recent Broadcasts */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recent Broadcasts</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="h-[400px]">
            {recentBroadcasts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <Megaphone className="h-10 w-10 mb-3 opacity-50" />
                <p className="text-sm">No broadcasts yet</p>
              </div>
            ) : (
              <div className="divide-y">
                {recentBroadcasts.map((broadcast) => (
                  <div key={broadcast.id} className="p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant="outline" className="text-xs">
                        {getGroupTypeLabel(broadcast.group?.group_type || "")}
                      </Badge>
                      <span className="text-xs text-muted-foreground ml-auto">
                        {format(new Date(broadcast.created_at), "MMM d, h:mm a")}
                      </span>
                    </div>
                    <p className="text-sm line-clamp-3">{broadcast.content}</p>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}