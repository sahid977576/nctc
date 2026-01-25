-- Add RLS policy to allow users to delete their own direct messages
CREATE POLICY "Users can delete their own messages"
ON public.direct_messages
FOR DELETE
USING (sender_id IN (
  SELECT id FROM profiles WHERE user_id = auth.uid()
));

-- Add RLS policy to allow users to delete their own group messages (already exists, but ensure it's complete)
-- The existing policy "Users can delete own messages or admins" already covers this