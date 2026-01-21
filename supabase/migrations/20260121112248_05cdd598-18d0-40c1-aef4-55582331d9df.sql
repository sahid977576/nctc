-- Drop existing restrictive policies on meeting_rooms
DROP POLICY IF EXISTS "Anyone can view active meeting rooms" ON public.meeting_rooms;
DROP POLICY IF EXISTS "Authenticated users can create meeting rooms" ON public.meeting_rooms;
DROP POLICY IF EXISTS "Hosts can update their meeting rooms" ON public.meeting_rooms;
DROP POLICY IF EXISTS "Hosts can delete their meeting rooms" ON public.meeting_rooms;

-- Drop existing restrictive policies on meeting_participants
DROP POLICY IF EXISTS "Anyone can view meeting participants" ON public.meeting_participants;
DROP POLICY IF EXISTS "Authenticated users can join meetings" ON public.meeting_participants;
DROP POLICY IF EXISTS "Users can update their own participant record" ON public.meeting_participants;
DROP POLICY IF EXISTS "Users can leave meetings" ON public.meeting_participants;

-- Create PERMISSIVE policies for meeting_rooms (allow all operations for authenticated users)
CREATE POLICY "Authenticated users can view meeting rooms"
ON public.meeting_rooms FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can create meeting rooms"
ON public.meeting_rooms FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can update meeting rooms"
ON public.meeting_rooms FOR UPDATE
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can delete meeting rooms"
ON public.meeting_rooms FOR DELETE
USING (auth.uid() IS NOT NULL);

-- Create PERMISSIVE policies for meeting_participants (allow all operations for authenticated users)
CREATE POLICY "Anyone can view meeting participants"
ON public.meeting_participants FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can insert participants"
ON public.meeting_participants FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can update participants"
ON public.meeting_participants FOR UPDATE
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can delete participants"
ON public.meeting_participants FOR DELETE
USING (auth.uid() IS NOT NULL);