-- Drop all existing RLS policies on courses table
DROP POLICY IF EXISTS "Admins can manage all courses" ON public.courses;
DROP POLICY IF EXISTS "Public can view active courses" ON public.courses;
DROP POLICY IF EXISTS "Teachers can view their assigned courses" ON public.courses;
DROP POLICY IF EXISTS "Students can view their enrolled courses" ON public.courses;

-- Create simple permissive policies for courses
CREATE POLICY "Anyone can view courses"
ON public.courses
FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can manage courses"
ON public.courses
FOR ALL
USING (auth.uid() IS NOT NULL);

-- Drop restrictive policies on enrollments
DROP POLICY IF EXISTS "Students can view their own enrollments" ON public.enrollments;
DROP POLICY IF EXISTS "Students can create their own enrollments" ON public.enrollments;
DROP POLICY IF EXISTS "Admins can manage all enrollments" ON public.enrollments;
DROP POLICY IF EXISTS "Teachers can view enrollments for their courses" ON public.enrollments;

-- Create simple permissive policies for enrollments
CREATE POLICY "Anyone can view enrollments"
ON public.enrollments
FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can manage enrollments"
ON public.enrollments
FOR ALL
USING (auth.uid() IS NOT NULL);

-- Drop restrictive policies on profiles
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Teachers can view student profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;

-- Create simple permissive policies for profiles
CREATE POLICY "Anyone can view profiles"
ON public.profiles
FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can manage profiles"
ON public.profiles
FOR ALL
USING (auth.uid() IS NOT NULL);