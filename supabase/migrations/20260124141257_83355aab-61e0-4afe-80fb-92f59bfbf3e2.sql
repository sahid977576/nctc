-- Create typing indicators table for real-time typing status
CREATE TABLE public.typing_indicators (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  conversation_with UUID NOT NULL,
  is_typing BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create unique constraint on user_id and conversation_with
CREATE UNIQUE INDEX typing_indicators_user_conversation_idx ON public.typing_indicators (user_id, conversation_with);

-- Enable RLS
ALTER TABLE public.typing_indicators ENABLE ROW LEVEL SECURITY;

-- Allow users to view typing status for their conversations
CREATE POLICY "Users can view typing status for their conversations"
ON public.typing_indicators
FOR SELECT
USING (
  conversation_with IN (SELECT id FROM profiles WHERE user_id = auth.uid())
  OR user_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
);

-- Allow users to update their own typing status
CREATE POLICY "Users can upsert their own typing status"
ON public.typing_indicators
FOR INSERT
WITH CHECK (user_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Users can update their own typing status"
ON public.typing_indicators
FOR UPDATE
USING (user_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Users can delete their own typing status"
ON public.typing_indicators
FOR DELETE
USING (user_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Enable realtime for typing indicators
ALTER PUBLICATION supabase_realtime ADD TABLE public.typing_indicators;