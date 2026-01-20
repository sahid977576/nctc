-- Fix RLS policies for live_classes - drop RESTRICTIVE and create PERMISSIVE
DROP POLICY IF EXISTS "Anyone can view live classes" ON public.live_classes;
DROP POLICY IF EXISTS "Authenticated users can manage live classes" ON public.live_classes;

-- Create PERMISSIVE policies (default)
CREATE POLICY "Anyone can view live classes"
ON public.live_classes
FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can manage live classes"
ON public.live_classes
FOR ALL
TO authenticated
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

-- Fix RLS policies for live_class_attendees
DROP POLICY IF EXISTS "Anyone can view attendees" ON public.live_class_attendees;
DROP POLICY IF EXISTS "Authenticated users can manage attendees" ON public.live_class_attendees;

CREATE POLICY "Anyone can view attendees"
ON public.live_class_attendees
FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can manage attendees"
ON public.live_class_attendees
FOR ALL
TO authenticated
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

-- Fix courses RLS (needed for joins)
DROP POLICY IF EXISTS "Anyone can view courses" ON public.courses;
DROP POLICY IF EXISTS "Authenticated users can manage courses" ON public.courses;

CREATE POLICY "Anyone can view courses"
ON public.courses
FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can manage courses"
ON public.courses
FOR ALL
TO authenticated
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

-- Fix enrollments RLS (needed for student course lookup)
DROP POLICY IF EXISTS "Anyone can view enrollments" ON public.enrollments;
DROP POLICY IF EXISTS "Authenticated users can manage enrollments" ON public.enrollments;

CREATE POLICY "Anyone can view enrollments"
ON public.enrollments
FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can manage enrollments"
ON public.enrollments
FOR ALL
TO authenticated
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

-- Fix profiles RLS (needed for host name lookup)
DROP POLICY IF EXISTS "Anyone can view profiles" ON public.profiles;
DROP POLICY IF EXISTS "Authenticated users can manage profiles" ON public.profiles;

CREATE POLICY "Anyone can view profiles"
ON public.profiles
FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can manage profiles"
ON public.profiles
FOR ALL
TO authenticated
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);