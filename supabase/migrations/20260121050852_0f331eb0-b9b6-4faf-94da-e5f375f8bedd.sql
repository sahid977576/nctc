-- Create table for tracking video/audio calls
CREATE TABLE public.video_calls (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  caller_id UUID NOT NULL,
  receiver_id UUID NOT NULL,
  room_name TEXT NOT NULL,
  call_type TEXT NOT NULL DEFAULT 'video', -- 'video' or 'audio'
  status TEXT NOT NULL DEFAULT 'ringing', -- 'ringing', 'active', 'ended', 'declined', 'missed'
  started_at TIMESTAMP WITH TIME ZONE,
  ended_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.video_calls ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view their own calls"
ON public.video_calls FOR SELECT
USING (
  caller_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()) OR
  receiver_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
);

CREATE POLICY "Authenticated users can create calls"
ON public.video_calls FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Users can update their own calls"
ON public.video_calls FOR UPDATE
USING (
  caller_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()) OR
  receiver_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
);

-- Enable realtime for call notifications
ALTER PUBLICATION supabase_realtime ADD TABLE public.video_calls;