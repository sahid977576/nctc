-- Add foreign key constraints that are missing
-- This will allow Supabase to properly resolve nested select queries

-- Add foreign key from enrollments.student_id to profiles.id (if not exists)
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'enrollments_student_id_fkey' 
    AND table_name = 'enrollments'
  ) THEN
    ALTER TABLE public.enrollments 
    ADD CONSTRAINT enrollments_student_id_fkey 
    FOREIGN KEY (student_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Add foreign key from enrollments.course_id to courses.id (if not exists)
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'enrollments_course_id_fkey' 
    AND table_name = 'enrollments'
  ) THEN
    ALTER TABLE public.enrollments 
    ADD CONSTRAINT enrollments_course_id_fkey 
    FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Add foreign key from courses.teacher_id to profiles.id (if not exists)
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'courses_teacher_id_fkey' 
    AND table_name = 'courses'
  ) THEN
    ALTER TABLE public.courses 
    ADD CONSTRAINT courses_teacher_id_fkey 
    FOREIGN KEY (teacher_id) REFERENCES public.profiles(id) ON DELETE SET NULL;
  END IF;
END $$;