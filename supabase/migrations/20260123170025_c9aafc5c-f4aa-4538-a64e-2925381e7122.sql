-- Create banners table for admin-managed promotional banners
CREATE TABLE public.banners (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  subtitle TEXT,
  link_url TEXT,
  link_text TEXT DEFAULT 'Learn More',
  bg_color TEXT DEFAULT 'primary',
  animation_type TEXT NOT NULL DEFAULT 'slide',
  is_active BOOLEAN NOT NULL DEFAULT true,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id)
);

-- Create noticeboard table for admin-managed notices
CREATE TABLE public.noticeboard (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  content TEXT NOT NULL,
  notice_type TEXT NOT NULL DEFAULT 'general',
  priority INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  starts_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE,
  related_course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL,
  related_live_class_id UUID REFERENCES public.live_classes(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id)
);

-- Enable RLS
ALTER TABLE public.banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.noticeboard ENABLE ROW LEVEL SECURITY;

-- RLS policies for banners
CREATE POLICY "Anyone can view active banners" 
ON public.banners 
FOR SELECT 
USING (is_active = true);

CREATE POLICY "Admins can manage banners" 
ON public.banners 
FOR ALL 
USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS policies for noticeboard
CREATE POLICY "Anyone can view active notices" 
ON public.noticeboard 
FOR SELECT 
USING (is_active = true AND (starts_at IS NULL OR starts_at <= now()) AND (expires_at IS NULL OR expires_at > now()));

CREATE POLICY "Admins can manage notices" 
ON public.noticeboard 
FOR ALL 
USING (has_role(auth.uid(), 'admin'::app_role));

-- Create trigger for updated_at on banners
CREATE TRIGGER update_banners_updated_at
BEFORE UPDATE ON public.banners
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create trigger for updated_at on noticeboard
CREATE TRIGGER update_noticeboard_updated_at
BEFORE UPDATE ON public.noticeboard
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create a function to auto-generate live class notices
CREATE OR REPLACE FUNCTION public.auto_generate_live_class_notice()
RETURNS TRIGGER AS $$
DECLARE
  course_title TEXT;
  host_name TEXT;
  notice_content TEXT;
BEGIN
  -- Get course title if exists
  IF NEW.course_id IS NOT NULL THEN
    SELECT title INTO course_title FROM public.courses WHERE id = NEW.course_id;
  ELSE
    course_title := 'General';
  END IF;

  -- Get host name
  SELECT full_name INTO host_name FROM public.profiles WHERE id = NEW.host_id;

  -- Generate notice based on status
  IF NEW.status = 'scheduled' AND (OLD IS NULL OR OLD.status != 'scheduled') THEN
    notice_content := '📅 Live Class: "' || NEW.title || '" for ' || course_title || ' scheduled on ' || 
                      to_char(NEW.scheduled_at AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY at HH12:MI AM') || 
                      ' by ' || COALESCE(host_name, 'Instructor') || '. Be ready 10 minutes before!';
    
    INSERT INTO public.noticeboard (content, notice_type, priority, related_course_id, related_live_class_id, expires_at)
    VALUES (notice_content, 'live_class_scheduled', 5, NEW.course_id, NEW.id, NEW.scheduled_at + interval '2 hours');
    
  ELSIF NEW.status = 'live' AND (OLD IS NULL OR OLD.status != 'live') THEN
    -- Delete scheduled notice
    DELETE FROM public.noticeboard WHERE related_live_class_id = NEW.id AND notice_type = 'live_class_scheduled';
    
    notice_content := '🔴 LIVE NOW: "' || NEW.title || '" for ' || course_title || ' has started! Join immediately!';
    
    INSERT INTO public.noticeboard (content, notice_type, priority, related_course_id, related_live_class_id, expires_at)
    VALUES (notice_content, 'live_class_live', 10, NEW.course_id, NEW.id, now() + interval '3 hours');
    
  ELSIF NEW.status = 'completed' AND (OLD IS NULL OR OLD.status != 'completed') THEN
    -- Delete live notice when class ends
    DELETE FROM public.noticeboard WHERE related_live_class_id = NEW.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger for auto-generating live class notices
CREATE TRIGGER auto_generate_live_class_notice_trigger
AFTER INSERT OR UPDATE OF status ON public.live_classes
FOR EACH ROW
EXECUTE FUNCTION public.auto_generate_live_class_notice();