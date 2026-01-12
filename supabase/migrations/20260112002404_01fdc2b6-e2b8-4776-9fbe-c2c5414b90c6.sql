-- Add RLS policy for students to view courses they are enrolled in
CREATE POLICY "Students can view their enrolled courses"
ON public.courses
FOR SELECT
USING (
  id IN (
    SELECT course_id FROM enrollments
    WHERE student_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  )
);