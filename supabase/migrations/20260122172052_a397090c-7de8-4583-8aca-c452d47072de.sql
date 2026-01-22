-- Create table for daily AI assignments
CREATE TABLE public.daily_assignments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  lesson_id UUID REFERENCES public.lessons(id) ON DELETE SET NULL,
  assignment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  questions JSONB NOT NULL,
  answers JSONB,
  ai_score INTEGER,
  ai_feedback TEXT,
  max_score INTEGER NOT NULL DEFAULT 100,
  time_spent_minutes INTEGER,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'expired')),
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(student_id, assignment_date)
);

-- Enable RLS
ALTER TABLE public.daily_assignments ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Students can view own assignments"
  ON public.daily_assignments FOR SELECT
  USING (student_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Students can update own assignments"
  ON public.daily_assignments FOR UPDATE
  USING (student_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Teachers and admins can view all assignments"
  ON public.daily_assignments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM user_roles 
      WHERE user_id = auth.uid() 
      AND role IN ('teacher', 'admin')
    )
  );

CREATE POLICY "System can insert assignments"
  ON public.daily_assignments FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.daily_assignments;

-- Create index for performance queries
CREATE INDEX idx_daily_assignments_student_date ON public.daily_assignments(student_id, assignment_date);
CREATE INDEX idx_daily_assignments_course ON public.daily_assignments(course_id);

-- Create trigger for updated_at
CREATE TRIGGER update_daily_assignments_updated_at
  BEFORE UPDATE ON public.daily_assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();