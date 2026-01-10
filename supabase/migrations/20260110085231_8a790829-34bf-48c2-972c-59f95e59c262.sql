-- Add foreign key constraints to properly link tables

-- profiles.user_id -> auth.users.id
ALTER TABLE public.profiles 
ADD CONSTRAINT fk_profiles_user_id 
FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- user_roles.user_id -> auth.users.id
ALTER TABLE public.user_roles 
ADD CONSTRAINT fk_user_roles_user_id 
FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- courses.teacher_id -> profiles.id (teacher's profile)
ALTER TABLE public.courses 
ADD CONSTRAINT fk_courses_teacher_id 
FOREIGN KEY (teacher_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- enrollments.student_id -> profiles.id (student's profile)
ALTER TABLE public.enrollments 
ADD CONSTRAINT fk_enrollments_student_id 
FOREIGN KEY (student_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

-- enrollments.course_id -> courses.id
ALTER TABLE public.enrollments 
ADD CONSTRAINT fk_enrollments_course_id 
FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE CASCADE;

-- payments.enrollment_id -> enrollments.id
ALTER TABLE public.payments 
ADD CONSTRAINT fk_payments_enrollment_id 
FOREIGN KEY (enrollment_id) REFERENCES public.enrollments(id) ON DELETE CASCADE;

-- Add unique constraint on enrollments to prevent duplicate enrollments
ALTER TABLE public.enrollments 
ADD CONSTRAINT unique_student_course 
UNIQUE (student_id, course_id);