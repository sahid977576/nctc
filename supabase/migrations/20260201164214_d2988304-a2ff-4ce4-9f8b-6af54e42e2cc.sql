-- Create sequence for teacher employee IDs
CREATE SEQUENCE IF NOT EXISTS public.teacher_employee_seq START WITH 1001;

-- Add employee_id column to profiles table for teachers
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS employee_id TEXT UNIQUE;

-- Create function to generate teacher employee ID
CREATE OR REPLACE FUNCTION public.generate_employee_id()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    seq_num INTEGER;
    emp_id TEXT;
BEGIN
    seq_num := nextval('public.teacher_employee_seq');
    emp_id := 'NCTC-EMP-' || EXTRACT(YEAR FROM NOW())::TEXT || '-' || LPAD(seq_num::TEXT, 4, '0');
    RETURN emp_id;
END;
$$;

-- Update existing teachers with employee IDs
DO $$
DECLARE
    teacher_record RECORD;
BEGIN
    FOR teacher_record IN 
        SELECT p.id 
        FROM public.profiles p
        INNER JOIN public.user_roles ur ON ur.user_id = p.user_id
        WHERE ur.role = 'teacher' AND p.employee_id IS NULL
    LOOP
        UPDATE public.profiles 
        SET employee_id = generate_employee_id()
        WHERE id = teacher_record.id;
    END LOOP;
END;
$$;

-- Create trigger to auto-generate employee_id for new teachers
CREATE OR REPLACE FUNCTION public.auto_generate_employee_id()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Check if this user has teacher role and no employee_id
    IF EXISTS (
        SELECT 1 FROM public.user_roles 
        WHERE user_id = NEW.user_id AND role = 'teacher'
    ) AND NEW.employee_id IS NULL THEN
        NEW.employee_id := generate_employee_id();
    END IF;
    RETURN NEW;
END;
$$;

-- Drop trigger if exists and recreate
DROP TRIGGER IF EXISTS trigger_auto_generate_employee_id ON public.profiles;
CREATE TRIGGER trigger_auto_generate_employee_id
BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.auto_generate_employee_id();