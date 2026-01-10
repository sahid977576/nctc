-- Add roll_number column to profiles table
ALTER TABLE public.profiles ADD COLUMN roll_number text UNIQUE;

-- Create index for faster lookups by roll number
CREATE INDEX idx_profiles_roll_number ON public.profiles(roll_number);