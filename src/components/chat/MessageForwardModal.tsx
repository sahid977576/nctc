import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Search, Send, Shield, GraduationCap, Users } from "lucide-react";

interface Contact {
  id: string;
  full_name: string;
  avatar_url: string | null;
  role?: "admin" | "teacher" | "student";
}

interface MessageForwardModalProps {
  isOpen: boolean;
  onClose: () => void;
  messageContent: string | null;
  messageFileUrl?: string | null;
  messageFileName?: string | null;
  messageFileType?: string | null;
  currentUserId: string;
  currentUserName: string;
  contacts: Contact[];
  userRole: "student" | "teacher" | "admin";
}

export function MessageForwardModal({
  isOpen,
  onClose,
  messageContent,
  messageFileUrl,
  messageFileName,
  messageFileType,
  currentUserId,
  currentUserName,
  contacts,
  userRole,
}: MessageForwardModalProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedContacts, setSelectedContacts] = useState<string[]>([]);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const filteredContacts = contacts.filter(
    (c) =>
      c.full_name.toLowerCase().includes(searchQuery.toLowerCase()) &&
      c.id !== currentUserId
  );

  const toggleContact = (contactId: string) => {
    setSelectedContacts((prev) =>
      prev.includes(contactId)
        ? prev.filter((id) => id !== contactId)
        : [...prev, contactId]
    );
  };

  const forwardMessage = useMutation({
    mutationFn: async () => {
      if (selectedContacts.length === 0) {
        throw new Error("Please select at least one contact");
      }

      const forwardedContent = messageContent
        ? `[Forwarded]\n${messageContent}`
        : "[Forwarded attachment]";

      const messages = selectedContacts.map((receiverId) => ({
        sender_id: currentUserId,
        receiver_id: receiverId,
        content: forwardedContent,
        file_url: messageFileUrl || null,
        file_name: messageFileName || null,
        file_type: messageFileType || null,
      }));

      const { error } = await supabase.from("direct_messages").insert(messages);
      if (error) throw error;

      // Send push notifications
      for (const receiverId of selectedContacts) {
        try {
          const { data: receiverProfile } = await supabase
            .from("profiles")
            .select("user_id")
            .eq("id", receiverId)
            .single();

          if (receiverProfile?.user_id) {
            await supabase.functions.invoke("send-push-notification", {
              body: {
                userId: receiverProfile.user_id,
                title: `Forwarded message from ${currentUserName}`,
                body: messageContent?.slice(0, 50) || "Sent an attachment",
                url:
                  userRole === "student"
                    ? "/student/messages"
                    : userRole === "teacher"
                    ? "/teacher/messages"
                    : "/admin/messages",
                tag: `dm-${currentUserId}`,
              },
            });
          }
        } catch (pushError) {
          console.error("Failed to send push notification:", pushError);
        }
      }
    },
    onSuccess: () => {
      toast({
        title: "Message forwarded",
        description: `Forwarded to ${selectedContacts.length} contact(s)`,
      });
      queryClient.invalidateQueries({ queryKey: ["dm-messages"] });
      setSelectedContacts([]);
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "Forward failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const handleClose = () => {
    setSelectedContacts([]);
    setSearchQuery("");
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Send className="w-5 h-5" />
            Forward Message
          </DialogTitle>
        </DialogHeader>

        {/* Message Preview */}
        <div className="p-3 bg-muted rounded-lg text-sm">
          {messageContent ? (
            <p className="line-clamp-3">{messageContent}</p>
          ) : messageFileName ? (
            <p className="text-muted-foreground">📎 {messageFileName}</p>
          ) : (
            <p className="text-muted-foreground">Attachment</p>
          )}
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search contacts..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>

        {/* Selected count */}
        {selectedContacts.length > 0 && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Users className="w-4 h-4" />
            <span>{selectedContacts.length} selected</span>
          </div>
        )}

        {/* Contact List */}
        <ScrollArea className="h-[300px] border rounded-lg">
          {filteredContacts.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground p-4">
              <Users className="w-8 h-8 mb-2 opacity-50" />
              <p className="text-sm">No contacts found</p>
            </div>
          ) : (
            <div className="p-2 space-y-1">
              {filteredContacts.map((contact) => (
                <label
                  key={contact.id}
                  className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted transition-colors cursor-pointer"
                >
                  <Checkbox
                    checked={selectedContacts.includes(contact.id)}
                    onCheckedChange={() => toggleContact(contact.id)}
                  />
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={contact.avatar_url || undefined} />
                    <AvatarFallback className="text-xs">
                      {getInitials(contact.full_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-sm truncate">
                        {contact.full_name}
                      </p>
                      {contact.role === "admin" && (
                        <Badge
                          variant="outline"
                          className="text-[10px] px-1 py-0 h-4 border-destructive text-destructive"
                        >
                          <Shield className="w-2.5 h-2.5 mr-0.5" />
                          Admin
                        </Badge>
                      )}
                      {contact.role === "teacher" && (
                        <Badge
                          variant="outline"
                          className="text-[10px] px-1 py-0 h-4 border-primary text-primary"
                        >
                          <GraduationCap className="w-2.5 h-2.5 mr-0.5" />
                          Teacher
                        </Badge>
                      )}
                      {contact.role === "student" && (
                        <Badge
                          variant="outline"
                          className="text-[10px] px-1 py-0 h-4 border-success text-success"
                        >
                          Student
                        </Badge>
                      )}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          )}
        </ScrollArea>

        {/* Forward Button */}
        <Button
          onClick={() => forwardMessage.mutate()}
          disabled={selectedContacts.length === 0 || forwardMessage.isPending}
          className="w-full"
        >
          <Send className="w-4 h-4 mr-2" />
          Forward to {selectedContacts.length || ""} Contact
          {selectedContacts.length !== 1 ? "s" : ""}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
