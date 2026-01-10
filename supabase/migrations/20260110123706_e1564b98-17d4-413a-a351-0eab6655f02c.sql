-- Create modules table for courses
CREATE TABLE public.modules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  module_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create lessons table for modules
CREATE TABLE public.lessons (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  module_id UUID NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT,
  video_url TEXT,
  duration_minutes INTEGER DEFAULT 0,
  lesson_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create student progress tracking table
CREATE TABLE public.student_progress (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  completed BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMP WITH TIME ZONE,
  progress_percentage INTEGER DEFAULT 0,
  time_spent_minutes INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(student_id, lesson_id)
);

-- Create payment settings table for Razorpay configuration
CREATE TABLE public.payment_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  setting_key TEXT NOT NULL UNIQUE,
  setting_value TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Insert default payment mode setting
INSERT INTO public.payment_settings (setting_key, setting_value) VALUES ('payment_mode', 'test');

-- Enable RLS on all tables
ALTER TABLE public.modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_settings ENABLE ROW LEVEL SECURITY;

-- RLS policies for modules
CREATE POLICY "Admins can manage all modules" ON public.modules FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Teachers can manage modules for their courses" ON public.modules FOR ALL USING (course_id IN (SELECT id FROM courses WHERE teacher_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())));
CREATE POLICY "Students can view published modules for enrolled courses" ON public.modules FOR SELECT USING (is_published = true AND course_id IN (SELECT course_id FROM enrollments WHERE student_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()) AND status = 'active'::enrollment_status));

-- RLS policies for lessons
CREATE POLICY "Admins can manage all lessons" ON public.lessons FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Teachers can manage lessons for their modules" ON public.lessons FOR ALL USING (module_id IN (SELECT m.id FROM modules m JOIN courses c ON m.course_id = c.id WHERE c.teacher_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())));
CREATE POLICY "Students can view published lessons" ON public.lessons FOR SELECT USING (is_published = true AND module_id IN (SELECT m.id FROM modules m WHERE m.is_published = true AND m.course_id IN (SELECT course_id FROM enrollments WHERE student_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()) AND status = 'active'::enrollment_status)));

-- RLS policies for student_progress
CREATE POLICY "Admins can view all progress" ON public.student_progress FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Teachers can view progress for their courses" ON public.student_progress FOR SELECT USING (lesson_id IN (SELECT l.id FROM lessons l JOIN modules m ON l.module_id = m.id JOIN courses c ON m.course_id = c.id WHERE c.teacher_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())));
CREATE POLICY "Students can manage their own progress" ON public.student_progress FOR ALL USING (student_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- RLS policies for payment_settings
CREATE POLICY "Admins can manage payment settings" ON public.payment_settings FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated users can view payment settings" ON public.payment_settings FOR SELECT USING (auth.uid() IS NOT NULL);

-- Create triggers for updated_at
CREATE TRIGGER update_modules_updated_at BEFORE UPDATE ON public.modules FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER update_lessons_updated_at BEFORE UPDATE ON public.lessons FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER update_student_progress_updated_at BEFORE UPDATE ON public.student_progress FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER update_payment_settings_updated_at BEFORE UPDATE ON public.payment_settings FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();