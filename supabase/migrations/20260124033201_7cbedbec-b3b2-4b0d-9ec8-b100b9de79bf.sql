-- Create user_notifications table for in-app notifications
CREATE TABLE public.user_notifications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info',
  is_read BOOLEAN NOT NULL DEFAULT false,
  link TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.user_notifications ENABLE ROW LEVEL SECURITY;

-- Users can only see their own notifications
CREATE POLICY "Users can view their own notifications"
ON public.user_notifications
FOR SELECT
USING (auth.uid() IN (
  SELECT user_id FROM public.profiles WHERE id = user_notifications.user_id
));

-- Users can update (mark as read) their own notifications
CREATE POLICY "Users can update their own notifications"
ON public.user_notifications
FOR UPDATE
USING (auth.uid() IN (
  SELECT user_id FROM public.profiles WHERE id = user_notifications.user_id
));

-- Service role can insert notifications
CREATE POLICY "Service role can insert notifications"
ON public.user_notifications
FOR INSERT
WITH CHECK (true);

-- Create index for faster queries
CREATE INDEX idx_user_notifications_user_id ON public.user_notifications(user_id);
CREATE INDEX idx_user_notifications_unread ON public.user_notifications(user_id, is_read) WHERE is_read = false;

-- Enable realtime for notifications
ALTER PUBLICATION supabase_realtime ADD TABLE public.user_notifications;

-- Create function to generate notifications for live classes
CREATE OR REPLACE FUNCTION public.notify_live_class_scheduled()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  student_record RECORD;
  course_title TEXT;
BEGIN
  -- Only trigger on scheduled live classes
  IF NEW.status = 'scheduled' AND NEW.course_id IS NOT NULL THEN
    -- Get course title
    SELECT title INTO course_title FROM courses WHERE id = NEW.course_id;
    
    -- Insert notification for all enrolled students
    FOR student_record IN 
      SELECT DISTINCT e.student_id 
      FROM enrollments e 
      WHERE e.course_id = NEW.course_id AND e.status = 'active'
    LOOP
      INSERT INTO user_notifications (user_id, title, message, type, link, metadata)
      VALUES (
        student_record.student_id,
        'Live Class Scheduled',
        'A new live class "' || NEW.title || '" has been scheduled for ' || COALESCE(course_title, 'your course') || ' on ' || to_char(NEW.scheduled_at AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY at HH12:MI AM'),
        'live_class',
        '/student/live-classes',
        jsonb_build_object('live_class_id', NEW.id, 'course_id', NEW.course_id)
      );
    END LOOP;
  END IF;
  
  -- Notify when class goes live
  IF NEW.status = 'live' AND OLD.status = 'scheduled' AND NEW.course_id IS NOT NULL THEN
    SELECT title INTO course_title FROM courses WHERE id = NEW.course_id;
    
    FOR student_record IN 
      SELECT DISTINCT e.student_id 
      FROM enrollments e 
      WHERE e.course_id = NEW.course_id AND e.status = 'active'
    LOOP
      INSERT INTO user_notifications (user_id, title, message, type, link, metadata)
      VALUES (
        student_record.student_id,
        '🔴 Live Now!',
        '"' || NEW.title || '" is now LIVE! Join now to attend.',
        'live_class_now',
        '/student/live-classes?join=' || NEW.id,
        jsonb_build_object('live_class_id', NEW.id, 'course_id', NEW.course_id)
      );
    END LOOP;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger for live class notifications
CREATE TRIGGER trigger_notify_live_class
AFTER INSERT OR UPDATE ON public.live_classes
FOR EACH ROW
EXECUTE FUNCTION public.notify_live_class_scheduled();

-- Create function to notify exam results
CREATE OR REPLACE FUNCTION public.notify_exam_result()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  exam_title TEXT;
  result_text TEXT;
BEGIN
  -- Only trigger when graded
  IF NEW.status = 'graded' AND (OLD IS NULL OR OLD.status != 'graded') THEN
    SELECT title INTO exam_title FROM exams WHERE id = NEW.exam_id;
    
    IF NEW.passed = true THEN
      result_text := 'Congratulations! You passed with ' || COALESCE(NEW.percentage, 0) || '%';
    ELSE
      result_text := 'You scored ' || COALESCE(NEW.percentage, 0) || '%. Keep practicing!';
    END IF;
    
    INSERT INTO user_notifications (user_id, title, message, type, link, metadata)
    VALUES (
      NEW.student_id,
      'Exam Result Available',
      'Your result for "' || COALESCE(exam_title, 'Exam') || '" is ready. ' || result_text,
      'exam_result',
      '/student/results',
      jsonb_build_object('exam_id', NEW.exam_id, 'passed', NEW.passed, 'percentage', NEW.percentage)
    );
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger for exam result notifications
CREATE TRIGGER trigger_notify_exam_result
AFTER INSERT OR UPDATE ON public.exam_submissions
FOR EACH ROW
EXECUTE FUNCTION public.notify_exam_result();

-- Create function to notify new direct messages
CREATE OR REPLACE FUNCTION public.notify_new_message()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  sender_name TEXT;
BEGIN
  -- Get sender name
  SELECT full_name INTO sender_name FROM profiles WHERE id = NEW.sender_id;
  
  INSERT INTO user_notifications (user_id, title, message, type, link, metadata)
  VALUES (
    NEW.receiver_id,
    'New Message',
    COALESCE(sender_name, 'Someone') || ' sent you a message',
    'message',
    '/student/messages',
    jsonb_build_object('sender_id', NEW.sender_id, 'message_id', NEW.id)
  );
  
  RETURN NEW;
END;
$$;

-- Create trigger for message notifications
CREATE TRIGGER trigger_notify_new_message
AFTER INSERT ON public.direct_messages
FOR EACH ROW
EXECUTE FUNCTION public.notify_new_message();