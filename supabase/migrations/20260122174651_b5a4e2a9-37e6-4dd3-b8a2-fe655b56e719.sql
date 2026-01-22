-- Add is_answered column to lesson_comments for teachers to mark comments as answered
ALTER TABLE public.lesson_comments 
ADD COLUMN IF NOT EXISTS is_answered boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS answered_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS answered_by uuid REFERENCES public.profiles(id);