-- Create trigger function for auto-generating exam notices
CREATE OR REPLACE FUNCTION public.auto_generate_exam_notice()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  course_title TEXT;
  teacher_name TEXT;
  notice_content TEXT;
BEGIN
  -- Get course title
  SELECT c.title, p.full_name INTO course_title, teacher_name 
  FROM public.courses c
  LEFT JOIN public.profiles p ON p.id = c.teacher_id
  WHERE c.id = NEW.course_id;

  -- If created_by is set, use that for teacher name
  IF NEW.created_by IS NOT NULL THEN
    SELECT full_name INTO teacher_name FROM public.profiles WHERE id = NEW.created_by;
  END IF;

  -- Generate notice when exam is published
  IF NEW.status = 'published' AND (OLD IS NULL OR OLD.status != 'published') THEN
    notice_content := '📝 <strong>Exam Scheduled:</strong> "' || NEW.title || '" for <strong>' || COALESCE(course_title, 'Course') || '</strong>';
    
    IF NEW.start_date IS NOT NULL THEN
      notice_content := notice_content || ' starts on <strong>' || to_char(NEW.start_date AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY at HH12:MI AM') || '</strong>';
    END IF;
    
    IF NEW.end_date IS NOT NULL THEN
      notice_content := notice_content || ' (ends: ' || to_char(NEW.end_date AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY') || ')';
    END IF;
    
    notice_content := notice_content || '. Duration: ' || NEW.duration_minutes || ' mins. By ' || COALESCE(teacher_name, 'Instructor') || '. Prepare well! 📚';
    
    INSERT INTO public.noticeboard (content, notice_type, priority, related_course_id, expires_at)
    VALUES (notice_content, 'announcement', 7, NEW.course_id, COALESCE(NEW.end_date, NEW.start_date + interval '7 days', now() + interval '14 days'));
  END IF;

  -- Remove notice when exam is closed or set back to draft
  IF NEW.status = 'closed' AND OLD.status = 'published' THEN
    -- Keep the notice but could mark completed
    NULL;
  END IF;

  RETURN NEW;
END;
$$;

-- Create trigger for exams
DROP TRIGGER IF EXISTS trigger_auto_exam_notice ON public.exams;
CREATE TRIGGER trigger_auto_exam_notice
  AFTER INSERT OR UPDATE ON public.exams
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_generate_exam_notice();

-- Update the live class notice function to include better teacher info
CREATE OR REPLACE FUNCTION public.auto_generate_live_class_notice()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  course_title TEXT;
  host_name TEXT;
  notice_content TEXT;
BEGIN
  -- Get course title if exists
  IF NEW.course_id IS NOT NULL THEN
    SELECT title INTO course_title FROM public.courses WHERE id = NEW.course_id;
  ELSE
    course_title := 'General Session';
  END IF;

  -- Get host name
  SELECT full_name INTO host_name FROM public.profiles WHERE id = NEW.host_id;

  -- Generate notice based on status
  IF NEW.status = 'scheduled' AND (OLD IS NULL OR OLD.status != 'scheduled') THEN
    notice_content := '📅 <strong>Live Class Scheduled:</strong> "' || NEW.title || '" for <strong>' || course_title || '</strong> on <strong>' || 
                      to_char(NEW.scheduled_at AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY at HH12:MI AM') || '</strong>' ||
                      ' by <strong>' || COALESCE(host_name, 'Instructor') || '</strong>. Duration: ' || NEW.duration_minutes || ' mins. Be ready 10 minutes before! 🎓';
    
    INSERT INTO public.noticeboard (content, notice_type, priority, related_course_id, related_live_class_id, expires_at)
    VALUES (notice_content, 'live_class_scheduled', 5, NEW.course_id, NEW.id, NEW.scheduled_at + interval '2 hours');
    
  ELSIF NEW.status = 'live' AND (OLD IS NULL OR OLD.status != 'live') THEN
    -- Delete scheduled notice
    DELETE FROM public.noticeboard WHERE related_live_class_id = NEW.id AND notice_type = 'live_class_scheduled';
    
    notice_content := '🔴 <strong>LIVE NOW:</strong> "' || NEW.title || '" for <strong>' || course_title || '</strong> has started with <strong>' || COALESCE(host_name, 'Instructor') || '</strong>! <a href="/student/live-classes" style="color: #3b82f6; text-decoration: underline;">Join Now →</a>';
    
    INSERT INTO public.noticeboard (content, notice_type, priority, related_course_id, related_live_class_id, expires_at)
    VALUES (notice_content, 'live_class_live', 10, NEW.course_id, NEW.id, now() + interval '3 hours');
    
  ELSIF NEW.status = 'completed' AND (OLD IS NULL OR OLD.status != 'completed') THEN
    -- Delete live notice when class ends
    DELETE FROM public.noticeboard WHERE related_live_class_id = NEW.id;
  END IF;

  RETURN NEW;
END;
$$;

-- Create trigger function for certificate issuance notices
CREATE OR REPLACE FUNCTION public.auto_generate_certificate_notice()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  student_name TEXT;
  course_title TEXT;
  notice_content TEXT;
BEGIN
  -- Only generate notice when certificate is issued
  IF NEW.status = 'issued' AND (OLD IS NULL OR OLD.status != 'issued') THEN
    -- Get student and course info
    SELECT p.full_name, c.title INTO student_name, course_title
    FROM public.profiles p, public.courses c
    WHERE p.id = NEW.student_id AND c.id = NEW.course_id;
    
    notice_content := '🎉 <strong>Congratulations!</strong> ' || COALESCE(student_name, 'A student') || 
                      ' has successfully completed <strong>' || COALESCE(course_title, 'the course') || 
                      '</strong> and received their certificate! 🏆';
    
    INSERT INTO public.noticeboard (content, notice_type, priority, related_course_id, expires_at)
    VALUES (notice_content, 'announcement', 3, NEW.course_id, now() + interval '3 days');
  END IF;

  RETURN NEW;
END;
$$;

-- Create trigger for certificates
DROP TRIGGER IF EXISTS trigger_auto_certificate_notice ON public.certificates;
CREATE TRIGGER trigger_auto_certificate_notice
  AFTER INSERT OR UPDATE ON public.certificates
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_generate_certificate_notice();