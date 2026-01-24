import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

interface TypingIndicatorProps {
  conversationWithId: string;
  currentUserId: string;
}

export function TypingIndicator({ conversationWithId, currentUserId }: TypingIndicatorProps) {
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    // Subscribe to typing indicator changes for this conversation
    const channel = supabase
      .channel(`typing-${conversationWithId}-${currentUserId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'typing_indicators',
          filter: `user_id=eq.${conversationWithId}`,
        },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            setIsTyping(false);
          } else if (payload.new && 'conversation_with' in payload.new) {
            const newData = payload.new as { conversation_with: string; is_typing: boolean };
            if (newData.conversation_with === currentUserId) {
              setIsTyping(newData.is_typing);
            }
          }
        }
      )
      .subscribe();

    // Initial fetch
    const fetchTypingStatus = async () => {
      const { data } = await supabase
        .from('typing_indicators')
        .select('is_typing')
        .eq('user_id', conversationWithId)
        .eq('conversation_with', currentUserId)
        .single();
      
      if (data) {
        setIsTyping(data.is_typing);
      }
    };

    fetchTypingStatus();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationWithId, currentUserId]);

  if (!isTyping) return null;

  return (
    <div className="flex items-center gap-2 px-4 py-2 text-sm text-muted-foreground">
      <div className="flex gap-1">
        <span className="animate-bounce" style={{ animationDelay: '0ms' }}>•</span>
        <span className="animate-bounce" style={{ animationDelay: '150ms' }}>•</span>
        <span className="animate-bounce" style={{ animationDelay: '300ms' }}>•</span>
      </div>
      <span>typing...</span>
    </div>
  );
}
