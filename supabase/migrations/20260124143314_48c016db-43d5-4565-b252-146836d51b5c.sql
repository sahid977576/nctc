-- Create pinned_messages table to track pinned messages
CREATE TABLE public.pinned_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  message_id UUID NOT NULL,
  message_type TEXT NOT NULL CHECK (message_type IN ('direct', 'group')),
  pinned_by UUID NOT NULL,
  conversation_id TEXT NOT NULL, -- For direct: sorted user ids, For group: group_id
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create unique constraint to prevent duplicate pins
CREATE UNIQUE INDEX idx_pinned_messages_unique ON public.pinned_messages (message_id, message_type, conversation_id);

-- Create index for fast lookups
CREATE INDEX idx_pinned_messages_conversation ON public.pinned_messages (conversation_id, message_type);

-- Enable RLS
ALTER TABLE public.pinned_messages ENABLE ROW LEVEL SECURITY;

-- Policy: Anyone authenticated can view pinned messages
CREATE POLICY "Authenticated users can view pinned messages"
ON public.pinned_messages
FOR SELECT
USING (auth.uid() IS NOT NULL);

-- Policy: Authenticated users can pin messages
CREATE POLICY "Authenticated users can pin messages"
ON public.pinned_messages
FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

-- Policy: Users can unpin messages they pinned or admins can unpin any
CREATE POLICY "Users can unpin messages"
ON public.pinned_messages
FOR DELETE
USING (
  pinned_by IN (
    SELECT profiles.id FROM profiles WHERE profiles.user_id = auth.uid()
  ) OR has_role(auth.uid(), 'admin'::app_role)
);

-- Enable realtime for pinned messages
ALTER PUBLICATION supabase_realtime ADD TABLE public.pinned_messages;