-- Create meeting rooms table for persistent meeting state
CREATE TABLE public.meeting_rooms (
  id TEXT PRIMARY KEY,
  live_class_id UUID REFERENCES public.live_classes(id) ON DELETE CASCADE,
  host_id UUID NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create meeting participants table for tracking all participants and their roles
CREATE TABLE public.meeting_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id TEXT NOT NULL REFERENCES public.meeting_rooms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  profile_id UUID REFERENCES public.profiles(id),
  peer_id TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'participant' CHECK (role IN ('host', 'cohost', 'participant')),
  audio_enabled BOOLEAN NOT NULL DEFAULT true,
  video_enabled BOOLEAN NOT NULL DEFAULT true,
  hand_raised BOOLEAN NOT NULL DEFAULT false,
  is_screen_sharing BOOLEAN NOT NULL DEFAULT false,
  is_connected BOOLEAN NOT NULL DEFAULT true,
  joined_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(room_id, user_id)
);

-- Create index for faster lookups
CREATE INDEX idx_meeting_participants_room_id ON public.meeting_participants(room_id);
CREATE INDEX idx_meeting_participants_user_id ON public.meeting_participants(user_id);
CREATE INDEX idx_meeting_rooms_is_active ON public.meeting_rooms(is_active);

-- Enable RLS
ALTER TABLE public.meeting_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meeting_participants ENABLE ROW LEVEL SECURITY;

-- RLS policies for meeting_rooms
CREATE POLICY "Anyone can view active meeting rooms"
ON public.meeting_rooms
FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can create meeting rooms"
ON public.meeting_rooms
FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Hosts can update their meeting rooms"
ON public.meeting_rooms
FOR UPDATE
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Hosts can delete their meeting rooms"
ON public.meeting_rooms
FOR DELETE
USING (auth.uid() IS NOT NULL);

-- RLS policies for meeting_participants
CREATE POLICY "Anyone can view meeting participants"
ON public.meeting_participants
FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can join meetings"
ON public.meeting_participants
FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Users can update their own participant record"
ON public.meeting_participants
FOR UPDATE
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Users can leave meetings"
ON public.meeting_participants
FOR DELETE
USING (auth.uid() IS NOT NULL);

-- Enable realtime for both tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.meeting_rooms;
ALTER PUBLICATION supabase_realtime ADD TABLE public.meeting_participants;

-- Trigger to update updated_at
CREATE TRIGGER update_meeting_rooms_updated_at
BEFORE UPDATE ON public.meeting_rooms
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER update_meeting_participants_last_seen
BEFORE UPDATE ON public.meeting_participants
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();