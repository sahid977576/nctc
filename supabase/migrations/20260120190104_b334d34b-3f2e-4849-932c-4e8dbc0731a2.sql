-- Add registration_number column to profiles for NGO registration
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS registration_number text;

-- Add marksheet_number column to exam_submissions for unique marksheet tracking
ALTER TABLE public.exam_submissions 
ADD COLUMN IF NOT EXISTS marksheet_number text;

-- Create sequence for marksheet numbers
CREATE SEQUENCE IF NOT EXISTS public.marksheet_seq START WITH 1 INCREMENT BY 1;

-- Create function to generate unique marksheet number
CREATE OR REPLACE FUNCTION public.generate_marksheet_number()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    seq_num INTEGER;
    marksheet_no TEXT;
BEGIN
    seq_num := nextval('public.marksheet_seq');
    marksheet_no := 'NCTC-MS-' || EXTRACT(YEAR FROM NOW())::TEXT || '-' || LPAD(seq_num::TEXT, 5, '0');
    RETURN marksheet_no;
END;
$$;

-- Update exam_submissions to auto-generate marksheet_number when graded
CREATE OR REPLACE FUNCTION public.auto_generate_marksheet_number()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Only generate marksheet number when status changes to 'graded' and doesn't have one
    IF NEW.status = 'graded' AND (OLD.status IS DISTINCT FROM 'graded') AND NEW.marksheet_number IS NULL THEN
        NEW.marksheet_number := generate_marksheet_number();
    END IF;
    RETURN NEW;
END;
$$;

-- Create trigger for auto-generating marksheet numbers
DROP TRIGGER IF EXISTS auto_generate_marksheet_trigger ON public.exam_submissions;
CREATE TRIGGER auto_generate_marksheet_trigger
BEFORE UPDATE ON public.exam_submissions
FOR EACH ROW
EXECUTE FUNCTION public.auto_generate_marksheet_number();