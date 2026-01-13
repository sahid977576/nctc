-- Simplify RLS policies on other tables

-- Modules
DROP POLICY IF EXISTS "Admins can manage all modules" ON public.modules;
DROP POLICY IF EXISTS "Teachers can manage modules for their courses" ON public.modules;
DROP POLICY IF EXISTS "Students can view published modules for enrolled courses" ON public.modules;

CREATE POLICY "Anyone can view modules"
ON public.modules
FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can manage modules"
ON public.modules
FOR ALL
USING (auth.uid() IS NOT NULL);

-- Lessons
DROP POLICY IF EXISTS "Admins can manage all lessons" ON public.lessons;
DROP POLICY IF EXISTS "Teachers can manage lessons for their modules" ON public.lessons;
DROP POLICY IF EXISTS "Students can view published lessons" ON public.lessons;

CREATE POLICY "Anyone can view lessons"
ON public.lessons
FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can manage lessons"
ON public.lessons
FOR ALL
USING (auth.uid() IS NOT NULL);

-- Exams
DROP POLICY IF EXISTS "Admins can manage all exams" ON public.exams;
DROP POLICY IF EXISTS "Teachers can manage exams for their courses" ON public.exams;
DROP POLICY IF EXISTS "Students can view published exams for enrolled courses" ON public.exams;

CREATE POLICY "Anyone can view exams"
ON public.exams
FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can manage exams"
ON public.exams
FOR ALL
USING (auth.uid() IS NOT NULL);

-- Exam Questions
DROP POLICY IF EXISTS "Admins can manage all questions" ON public.exam_questions;
DROP POLICY IF EXISTS "Teachers can manage questions for their exams" ON public.exam_questions;
DROP POLICY IF EXISTS "Students can view questions for published exams they have acces" ON public.exam_questions;

CREATE POLICY "Anyone can view exam questions"
ON public.exam_questions
FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can manage exam questions"
ON public.exam_questions
FOR ALL
USING (auth.uid() IS NOT NULL);

-- Exam Submissions
DROP POLICY IF EXISTS "Admins can manage all submissions" ON public.exam_submissions;
DROP POLICY IF EXISTS "Teachers can view and grade submissions for their exams" ON public.exam_submissions;
DROP POLICY IF EXISTS "Students can manage their own submissions" ON public.exam_submissions;

CREATE POLICY "Anyone can view exam submissions"
ON public.exam_submissions
FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can manage exam submissions"
ON public.exam_submissions
FOR ALL
USING (auth.uid() IS NOT NULL);

-- Certificates
DROP POLICY IF EXISTS "Admins can manage all certificates" ON public.certificates;
DROP POLICY IF EXISTS "Teachers can view certificates for their courses" ON public.certificates;
DROP POLICY IF EXISTS "Students can view their own certificates" ON public.certificates;

CREATE POLICY "Anyone can view certificates"
ON public.certificates
FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can manage certificates"
ON public.certificates
FOR ALL
USING (auth.uid() IS NOT NULL);

-- Payments
DROP POLICY IF EXISTS "Students can view their own payments" ON public.payments;
DROP POLICY IF EXISTS "Students can create their own payments" ON public.payments;
DROP POLICY IF EXISTS "Admins can manage all payments" ON public.payments;

CREATE POLICY "Anyone can view payments"
ON public.payments
FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can manage payments"
ON public.payments
FOR ALL
USING (auth.uid() IS NOT NULL);

-- Student Progress
DROP POLICY IF EXISTS "Admins can view all progress" ON public.student_progress;
DROP POLICY IF EXISTS "Teachers can view progress for their courses" ON public.student_progress;
DROP POLICY IF EXISTS "Students can manage their own progress" ON public.student_progress;

CREATE POLICY "Anyone can view student progress"
ON public.student_progress
FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can manage student progress"
ON public.student_progress
FOR ALL
USING (auth.uid() IS NOT NULL);

-- User Roles
DROP POLICY IF EXISTS "Users can view their own roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can view all roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can manage roles" ON public.user_roles;

CREATE POLICY "Anyone can view user roles"
ON public.user_roles
FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can manage user roles"
ON public.user_roles
FOR ALL
USING (auth.uid() IS NOT NULL);