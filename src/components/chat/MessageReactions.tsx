import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Smile, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface MessageReactionsProps {
  messageId: string;
  messageType: "direct" | "group";
  currentUserId: string;
  isOwnMessage?: boolean;
}

interface Reaction {
  id: string;
  message_id: string;
  message_type: string;
  user_id: string;
  emoji: string;
  created_at: string;
}

interface ReactionCount {
  emoji: string;
  count: number;
  users: string[];
  hasReacted: boolean;
}

const EMOJI_OPTIONS = ["👍", "❤️", "😂", "😮", "😢", "🎉", "🔥", "👏"];

export function MessageReactions({ 
  messageId, 
  messageType, 
  currentUserId,
  isOwnMessage = false 
}: MessageReactionsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const queryClient = useQueryClient();

  // Fetch reactions for this message
  const { data: reactions = [] } = useQuery({
    queryKey: ["message-reactions", messageId, messageType],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("message_reactions")
        .select("*")
        .eq("message_id", messageId)
        .eq("message_type", messageType);

      if (error) throw error;
      return data as Reaction[];
    },
  });

  // Group reactions by emoji
  const reactionCounts: ReactionCount[] = EMOJI_OPTIONS
    .map((emoji) => {
      const emojiReactions = reactions.filter((r) => r.emoji === emoji);
      return {
        emoji,
        count: emojiReactions.length,
        users: emojiReactions.map((r) => r.user_id),
        hasReacted: emojiReactions.some((r) => r.user_id === currentUserId),
      };
    })
    .filter((r) => r.count > 0);

  // Toggle reaction mutation
  const toggleReaction = useMutation({
    mutationFn: async (emoji: string) => {
      const existingReaction = reactions.find(
        (r) => r.emoji === emoji && r.user_id === currentUserId
      );

      if (existingReaction) {
        // Remove reaction
        const { error } = await supabase
          .from("message_reactions")
          .delete()
          .eq("id", existingReaction.id);

        if (error) throw error;
      } else {
        // Add reaction
        const { error } = await supabase.from("message_reactions").insert({
          message_id: messageId,
          message_type: messageType,
          user_id: currentUserId,
          emoji,
        });

        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["message-reactions", messageId, messageType] });
      setIsOpen(false);
    },
    onError: (error) => {
      console.error("Failed to toggle reaction:", error);
      toast.error("Failed to add reaction");
    },
  });

  const handleEmojiClick = (emoji: string) => {
    toggleReaction.mutate(emoji);
  };

  return (
    <div className={cn("flex items-center gap-1 flex-wrap", isOwnMessage ? "justify-end" : "justify-start")}>
      {/* Display existing reactions */}
      {reactionCounts.map((reaction) => (
        <button
          key={reaction.emoji}
          onClick={() => handleEmojiClick(reaction.emoji)}
          className={cn(
            "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs transition-colors",
            reaction.hasReacted
              ? "bg-primary/20 border border-primary/30"
              : "bg-muted hover:bg-muted/80 border border-transparent"
          )}
        >
          <span>{reaction.emoji}</span>
          <span className="text-muted-foreground">{reaction.count}</span>
        </button>
      ))}

      {/* Add reaction button */}
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
          >
            {reactionCounts.length > 0 ? (
              <Plus className="h-3 w-3" />
            ) : (
              <Smile className="h-3 w-3" />
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-2" side="top" align="start">
          <div className="flex gap-1">
            {EMOJI_OPTIONS.map((emoji) => {
              const hasReacted = reactions.some(
                (r) => r.emoji === emoji && r.user_id === currentUserId
              );
              return (
                <button
                  key={emoji}
                  onClick={() => handleEmojiClick(emoji)}
                  className={cn(
                    "p-1.5 rounded hover:bg-muted transition-colors text-lg",
                    hasReacted && "bg-primary/20"
                  )}
                  disabled={toggleReaction.isPending}
                >
                  {emoji}
                </button>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}