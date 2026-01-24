import { useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

export function useTypingIndicator(currentUserId: string, conversationWithId: string | null) {
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isTypingRef = useRef(false);

  const setTyping = useCallback(async (typing: boolean) => {
    if (!conversationWithId || isTypingRef.current === typing) return;
    
    isTypingRef.current = typing;

    try {
      if (typing) {
        // Upsert typing status
        await supabase
          .from('typing_indicators')
          .upsert(
            {
              user_id: currentUserId,
              conversation_with: conversationWithId,
              is_typing: true,
              updated_at: new Date().toISOString(),
            },
            {
              onConflict: 'user_id,conversation_with',
            }
          );
      } else {
        // Delete typing status when not typing
        await supabase
          .from('typing_indicators')
          .delete()
          .eq('user_id', currentUserId)
          .eq('conversation_with', conversationWithId);
      }
    } catch (error) {
      console.error('Failed to update typing status:', error);
    }
  }, [currentUserId, conversationWithId]);

  const handleTyping = useCallback(() => {
    // Set typing to true
    setTyping(true);

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Set timeout to clear typing after 2 seconds of no activity
    typingTimeoutRef.current = setTimeout(() => {
      setTyping(false);
    }, 2000);
  }, [setTyping]);

  const clearTyping = useCallback(() => {
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    setTyping(false);
  }, [setTyping]);

  return { handleTyping, clearTyping };
}
