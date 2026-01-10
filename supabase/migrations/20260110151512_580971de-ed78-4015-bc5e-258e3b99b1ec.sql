-- Drop the existing restrictive policies for admins
DROP POLICY IF EXISTS "Anyone authenticated can view active courses" ON public.courses;
DROP POLICY IF EXISTS "Anyone can view active courses" ON public.courses;

-- Create policy that allows anyone to view active courses
CREATE POLICY "Public can view active courses" 
ON public.courses 
FOR SELECT 
USING (is_active = true);

-- Add a separate policy for teachers to view courses assigned to them (even inactive)
CREATE POLICY "Teachers can view their assigned courses" 
ON public.courses 
FOR SELECT 
USING (teacher_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));