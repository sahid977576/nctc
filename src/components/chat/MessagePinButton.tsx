import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Pin, PinOff } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface MessagePinButtonProps {
  messageId: string;
  messageType: "direct" | "group";
  conversationId: string;
  currentUserId: string;
  className?: string;
}

export function MessagePinButton({
  messageId,
  messageType,
  conversationId,
  currentUserId,
  className,
}: MessagePinButtonProps) {
  const queryClient = useQueryClient();

  // Check if message is pinned
  const { data: isPinned = false } = useQuery({
    queryKey: ["message-pinned", messageId, messageType, conversationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pinned_messages")
        .select("id")
        .eq("message_id", messageId)
        .eq("message_type", messageType)
        .eq("conversation_id", conversationId)
        .maybeSingle();

      if (error) throw error;
      return !!data;
    },
  });

  // Pin message mutation
  const pinMessage = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("pinned_messages").insert({
        message_id: messageId,
        message_type: messageType,
        conversation_id: conversationId,
        pinned_by: currentUserId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["message-pinned", messageId] });
      queryClient.invalidateQueries({ queryKey: ["pinned-messages", conversationId] });
      toast.success("Message pinned");
    },
    onError: (error: any) => {
      if (error.code === "23505") {
        toast.info("Message is already pinned");
      } else {
        toast.error("Failed to pin message");
      }
    },
  });

  // Unpin message mutation
  const unpinMessage = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("pinned_messages")
        .delete()
        .eq("message_id", messageId)
        .eq("message_type", messageType)
        .eq("conversation_id", conversationId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["message-pinned", messageId] });
      queryClient.invalidateQueries({ queryKey: ["pinned-messages", conversationId] });
      toast.success("Message unpinned");
    },
    onError: () => {
      toast.error("Failed to unpin message");
    },
  });

  const handleTogglePin = () => {
    if (isPinned) {
      unpinMessage.mutate();
    } else {
      pinMessage.mutate();
    }
  };

  return (
    <Button
      variant="ghost"
      size="icon"
      className={cn(
        "h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity",
        isPinned && "opacity-100 text-primary",
        className
      )}
      onClick={handleTogglePin}
      disabled={pinMessage.isPending || unpinMessage.isPending}
      title={isPinned ? "Unpin message" : "Pin message"}
    >
      {isPinned ? <PinOff className="w-3 h-3" /> : <Pin className="w-3 h-3" />}
    </Button>
  );
}
