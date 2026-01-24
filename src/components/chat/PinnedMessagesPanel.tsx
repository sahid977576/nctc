import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Pin, X, ChevronDown, ChevronUp } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { toast } from "sonner";

interface PinnedMessage {
  id: string;
  message_id: string;
  message_type: "direct" | "group";
  created_at: string;
  content: string | null;
  sender_name: string;
  sender_avatar: string | null;
}

interface PinnedMessagesPanelProps {
  conversationId: string;
  messageType: "direct" | "group";
  onNavigateToMessage: (messageId: string) => void;
  currentUserId: string;
}

export function PinnedMessagesPanel({
  conversationId,
  messageType,
  onNavigateToMessage,
  currentUserId,
}: PinnedMessagesPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const queryClient = useQueryClient();

  // Fetch pinned messages
  const { data: pinnedMessages = [], isLoading } = useQuery({
    queryKey: ["pinned-messages", conversationId, messageType],
    queryFn: async () => {
      // Get pinned message records
      const { data: pinned, error: pinnedError } = await supabase
        .from("pinned_messages")
        .select("*")
        .eq("conversation_id", conversationId)
        .eq("message_type", messageType)
        .order("created_at", { ascending: false });

      if (pinnedError) throw pinnedError;
      if (!pinned || pinned.length === 0) return [];

      // Fetch the actual messages
      const messageIds = pinned.map((p) => p.message_id);
      
      if (messageType === "direct") {
        const { data: messages, error: msgError } = await supabase
          .from("direct_messages")
          .select("id, content, sender_id, created_at")
          .in("id", messageIds);

        if (msgError) throw msgError;

        // Get sender info
        const senderIds = [...new Set(messages?.map((m) => m.sender_id) || [])];
        const { data: senders } = await supabase
          .from("profiles")
          .select("id, full_name, avatar_url")
          .in("id", senderIds);

        const senderMap = new Map(senders?.map((s) => [s.id, s]) || []);

        return pinned
          .map((p) => {
            const msg = messages?.find((m) => m.id === p.message_id);
            const sender = msg ? senderMap.get(msg.sender_id) : null;
            return {
              id: p.id,
              message_id: p.message_id,
              message_type: p.message_type,
              created_at: p.created_at,
              content: msg?.content || "[Message not found]",
              sender_name: sender?.full_name || "Unknown",
              sender_avatar: sender?.avatar_url || null,
            };
          })
          .filter((p) => p.content !== "[Message not found]") as PinnedMessage[];
      } else {
        const { data: messages, error: msgError } = await supabase
          .from("group_messages")
          .select("id, content, sender_id, created_at")
          .in("id", messageIds);

        if (msgError) throw msgError;

        // Get sender info
        const senderIds = [...new Set(messages?.map((m) => m.sender_id) || [])];
        const { data: senders } = await supabase
          .from("profiles")
          .select("id, full_name, avatar_url")
          .in("id", senderIds);

        const senderMap = new Map(senders?.map((s) => [s.id, s]) || []);

        return pinned
          .map((p) => {
            const msg = messages?.find((m) => m.id === p.message_id);
            const sender = msg ? senderMap.get(msg.sender_id) : null;
            return {
              id: p.id,
              message_id: p.message_id,
              message_type: p.message_type,
              created_at: p.created_at,
              content: msg?.content || "[Message not found]",
              sender_name: sender?.full_name || "Unknown",
              sender_avatar: sender?.avatar_url || null,
            };
          })
          .filter((p) => p.content !== "[Message not found]") as PinnedMessage[];
      }
    },
  });

  // Unpin mutation
  const unpinMessage = useMutation({
    mutationFn: async (pinnedId: string) => {
      const { error } = await supabase
        .from("pinned_messages")
        .delete()
        .eq("id", pinnedId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pinned-messages", conversationId] });
      toast.success("Message unpinned");
    },
    onError: () => {
      toast.error("Failed to unpin message");
    },
  });

  if (isLoading || pinnedMessages.length === 0) return null;

  return (
    <div className="border-b bg-muted/30">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between p-2 hover:bg-muted/50 transition-colors"
      >
        <div className="flex items-center gap-2 text-sm">
          <Pin className="h-4 w-4 text-primary" />
          <span className="font-medium">{pinnedMessages.length} Pinned Message{pinnedMessages.length > 1 ? "s" : ""}</span>
        </div>
        {isExpanded ? (
          <ChevronUp className="h-4 w-4 text-muted-foreground" />
        ) : (
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        )}
      </button>

      {isExpanded && (
        <ScrollArea className="max-h-48">
          <div className="p-2 space-y-2">
            {pinnedMessages.map((pinned) => (
              <div
                key={pinned.id}
                className="flex items-start gap-2 p-2 rounded-lg bg-background hover:bg-muted/50 cursor-pointer group"
                onClick={() => onNavigateToMessage(pinned.message_id)}
              >
                <Avatar className="h-6 w-6">
                  <AvatarImage src={pinned.sender_avatar || undefined} />
                  <AvatarFallback className="text-xs">
                    {pinned.sender_name.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium">{pinned.sender_name}</span>
                    <span className="text-xs text-muted-foreground">
                      {format(new Date(pinned.created_at), "MMM d")}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground truncate">
                    {pinned.content}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 opacity-0 group-hover:opacity-100 shrink-0"
                  onClick={(e) => {
                    e.stopPropagation();
                    unpinMessage.mutate(pinned.id);
                  }}
                  title="Unpin message"
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ))}
          </div>
        </ScrollArea>
      )}
    </div>
  );
}
