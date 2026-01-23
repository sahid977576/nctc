
-- Function to generate notice when exam results are graded (batch summary)
CREATE OR REPLACE FUNCTION public.auto_generate_result_notice()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  exam_title TEXT;
  course_title TEXT;
  total_submissions INTEGER;
  passed_count INTEGER;
  failed_count INTEGER;
  pass_percentage NUMERIC;
  notice_content TEXT;
BEGIN
  -- Only trigger when status changes to 'graded'
  IF NEW.status = 'graded' AND (OLD IS NULL OR OLD.status != 'graded') THEN
    -- Get exam and course info
    SELECT e.title, c.title INTO exam_title, course_title
    FROM public.exams e
    LEFT JOIN public.courses c ON c.id = e.course_id
    WHERE e.id = NEW.exam_id;
    
    -- Get statistics for this exam
    SELECT 
      COUNT(*),
      COUNT(*) FILTER (WHERE passed = true),
      COUNT(*) FILTER (WHERE passed = false OR passed IS NULL)
    INTO total_submissions, passed_count, failed_count
    FROM public.exam_submissions
    WHERE exam_id = NEW.exam_id AND status = 'graded';
    
    -- Calculate pass percentage
    IF total_submissions > 0 THEN
      pass_percentage := ROUND((passed_count::NUMERIC / total_submissions::NUMERIC) * 100, 1);
    ELSE
      pass_percentage := 0;
    END IF;
    
    -- Only create notice if we have at least 1 graded submission (to avoid duplicate notices, check if similar notice exists in last hour)
    IF NOT EXISTS (
      SELECT 1 FROM public.noticeboard 
      WHERE content LIKE '%Results Published%' || exam_title || '%'
      AND created_at > now() - interval '1 hour'
    ) THEN
      notice_content := '📊 <strong>Results Published:</strong> "' || exam_title || '" for <strong>' || COALESCE(course_title, 'Course') || '</strong>. ' ||
                        '✅ Passed: <strong>' || passed_count || '</strong> | ❌ Failed: <strong>' || failed_count || '</strong> | ' ||
                        '📈 Pass Rate: <strong>' || pass_percentage || '%</strong>. Check your results now! 🎯';
      
      INSERT INTO public.noticeboard (content, notice_type, priority, related_course_id, expires_at)
      VALUES (notice_content, 'announcement', 6, (SELECT course_id FROM public.exams WHERE id = NEW.exam_id), now() + interval '7 days');
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

-- Trigger for exam submissions grading
DROP TRIGGER IF EXISTS trigger_auto_generate_result_notice ON public.exam_submissions;
CREATE TRIGGER trigger_auto_generate_result_notice
AFTER UPDATE ON public.exam_submissions
FOR EACH ROW
EXECUTE FUNCTION public.auto_generate_result_notice();

-- Function to generate notice when new course is added
CREATE OR REPLACE FUNCTION public.auto_generate_course_notice()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  teacher_name TEXT;
  notice_content TEXT;
  price_text TEXT;
BEGIN
  -- New course added
  IF TG_OP = 'INSERT' AND NEW.is_active = true THEN
    -- Get teacher name
    SELECT full_name INTO teacher_name FROM public.profiles WHERE id = NEW.teacher_id;
    
    -- Format price
    IF NEW.offer_price IS NOT NULL AND NEW.offer_price < NEW.price THEN
      price_text := '💰 Special Offer: <strong>₹' || NEW.offer_price || '</strong> <s>₹' || NEW.price || '</s>';
    ELSIF NEW.price > 0 THEN
      price_text := '💰 Fee: <strong>₹' || NEW.price || '</strong>';
    ELSE
      price_text := '🆓 <strong>Free Course!</strong>';
    END IF;
    
    notice_content := '🆕 <strong>New Course Launched:</strong> "' || NEW.title || '" - ' || 
                      COALESCE(LEFT(NEW.description, 100), 'Exciting new content awaits!') || 
                      CASE WHEN LENGTH(NEW.description) > 100 THEN '...' ELSE '' END ||
                      ' | Duration: <strong>' || NEW.duration_months || ' months</strong>. ' || price_text ||
                      ' | Instructor: <strong>' || COALESCE(teacher_name, 'Expert Faculty') || '</strong>. Enroll now! 🚀';
    
    INSERT INTO public.noticeboard (content, notice_type, priority, related_course_id, expires_at)
    VALUES (notice_content, 'announcement', 8, NEW.id, now() + interval '14 days');
  END IF;

  RETURN NEW;
END;
$function$;

-- Trigger for new courses
DROP TRIGGER IF EXISTS trigger_auto_generate_course_notice ON public.courses;
CREATE TRIGGER trigger_auto_generate_course_notice
AFTER INSERT ON public.courses
FOR EACH ROW
EXECUTE FUNCTION public.auto_generate_course_notice();

-- Function to generate notice when course content (modules/lessons) is updated
CREATE OR REPLACE FUNCTION public.auto_generate_content_update_notice()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  course_title TEXT;
  course_id_val UUID;
  notice_content TEXT;
  content_type TEXT;
BEGIN
  -- Determine if this is a module or lesson
  IF TG_TABLE_NAME = 'modules' THEN
    content_type := 'module';
    course_id_val := NEW.course_id;
    
    -- Only notify for new published modules
    IF TG_OP = 'INSERT' AND NEW.is_published = true THEN
      SELECT title INTO course_title FROM public.courses WHERE id = course_id_val;
      
      notice_content := '📚 <strong>New Module Added:</strong> "' || NEW.title || '" has been added to <strong>' || COALESCE(course_title, 'Course') || '</strong>. ' ||
                        COALESCE(LEFT(NEW.description, 80), 'New learning content available!') ||
                        CASE WHEN LENGTH(NEW.description) > 80 THEN '...' ELSE '' END ||
                        ' Start learning now! 📖';
      
      INSERT INTO public.noticeboard (content, notice_type, priority, related_course_id, expires_at)
      VALUES (notice_content, 'update', 4, course_id_val, now() + interval '5 days');
    END IF;
    
  ELSIF TG_TABLE_NAME = 'lessons' THEN
    content_type := 'lesson';
    
    -- Get course_id from module
    SELECT m.course_id, c.title INTO course_id_val, course_title
    FROM public.modules m
    LEFT JOIN public.courses c ON c.id = m.course_id
    WHERE m.id = NEW.module_id;
    
    -- Only notify for new published lessons with video
    IF TG_OP = 'INSERT' AND NEW.is_published = true AND NEW.video_url IS NOT NULL THEN
      -- Avoid spam - check if similar notice exists recently
      IF NOT EXISTS (
        SELECT 1 FROM public.noticeboard 
        WHERE content LIKE '%New Lesson%' || NEW.title || '%'
        AND created_at > now() - interval '30 minutes'
      ) THEN
        notice_content := '🎬 <strong>New Lesson:</strong> "' || NEW.title || '" added to <strong>' || COALESCE(course_title, 'Course') || '</strong>. ' ||
                          CASE WHEN NEW.duration_minutes > 0 THEN '⏱️ Duration: ' || NEW.duration_minutes || ' mins. ' ELSE '' END ||
                          'Watch and learn! 🎓';
        
        INSERT INTO public.noticeboard (content, notice_type, priority, related_course_id, expires_at)
        VALUES (notice_content, 'update', 3, course_id_val, now() + interval '3 days');
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

-- Triggers for content updates
DROP TRIGGER IF EXISTS trigger_auto_generate_module_notice ON public.modules;
CREATE TRIGGER trigger_auto_generate_module_notice
AFTER INSERT ON public.modules
FOR EACH ROW
EXECUTE FUNCTION public.auto_generate_content_update_notice();

DROP TRIGGER IF EXISTS trigger_auto_generate_lesson_notice ON public.lessons;
CREATE TRIGGER trigger_auto_generate_lesson_notice
AFTER INSERT ON public.lessons
FOR EACH ROW
EXECUTE FUNCTION public.auto_generate_content_update_notice();
