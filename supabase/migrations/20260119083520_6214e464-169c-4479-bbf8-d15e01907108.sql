-- Create storage bucket for lesson videos
INSERT INTO storage.buckets (id, name, public)
VALUES ('lesson-videos', 'lesson-videos', true)
ON CONFLICT (id) DO NOTHING;

-- Create storage policies for lesson videos
CREATE POLICY "Anyone can view lesson videos"
ON storage.objects FOR SELECT
USING (bucket_id = 'lesson-videos');

CREATE POLICY "Teachers can upload lesson videos"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'lesson-videos' AND auth.uid() IS NOT NULL);

CREATE POLICY "Teachers can update lesson videos"
ON storage.objects FOR UPDATE
USING (bucket_id = 'lesson-videos' AND auth.uid() IS NOT NULL);

CREATE POLICY "Teachers can delete lesson videos"
ON storage.objects FOR DELETE
USING (bucket_id = 'lesson-videos' AND auth.uid() IS NOT NULL);

-- Create live_classes table
CREATE TABLE public.live_classes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE,
  host_id UUID NOT NULL,
  scheduled_at TIMESTAMP WITH TIME ZONE NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  meeting_url TEXT,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'live', 'completed', 'cancelled')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on live_classes
ALTER TABLE public.live_classes ENABLE ROW LEVEL SECURITY;

-- RLS policies for live_classes
CREATE POLICY "Anyone can view live classes"
ON public.live_classes FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can manage live classes"
ON public.live_classes FOR ALL
USING (auth.uid() IS NOT NULL);

-- Create live_class_attendees table
CREATE TABLE public.live_class_attendees (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  live_class_id UUID REFERENCES public.live_classes(id) ON DELETE CASCADE,
  student_id UUID NOT NULL,
  joined_at TIMESTAMP WITH TIME ZONE,
  left_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on live_class_attendees
ALTER TABLE public.live_class_attendees ENABLE ROW LEVEL SECURITY;

-- RLS policies for live_class_attendees
CREATE POLICY "Anyone can view attendees"
ON public.live_class_attendees FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can manage attendees"
ON public.live_class_attendees FOR ALL
USING (auth.uid() IS NOT NULL);

-- Add realtime for live classes
ALTER PUBLICATION supabase_realtime ADD TABLE public.live_classes;