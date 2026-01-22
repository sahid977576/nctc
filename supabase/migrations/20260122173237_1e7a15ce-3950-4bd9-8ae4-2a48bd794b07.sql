-- Add study reminders preference column to profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS study_reminders_enabled BOOLEAN DEFAULT false;