-- Add teacher-specific fields to profiles table
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS bio TEXT,
ADD COLUMN IF NOT EXISTS date_of_birth DATE,
ADD COLUMN IF NOT EXISTS teacher_message TEXT;

-- Add comment for clarity
COMMENT ON COLUMN public.profiles.bio IS 'Teacher bio/description for About page';
COMMENT ON COLUMN public.profiles.teacher_message IS 'Personal message from teacher for About page';