-- Create trigger to auto-generate marksheet numbers for existing and future graded submissions
CREATE OR REPLACE FUNCTION public.auto_generate_marksheet_number()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    -- Generate marksheet number when status is or becomes 'graded' and doesn't have one
    IF NEW.status = 'graded' AND NEW.marksheet_number IS NULL THEN
        NEW.marksheet_number := generate_marksheet_number();
    END IF;
    RETURN NEW;
END;
$function$;

-- Drop existing trigger if any
DROP TRIGGER IF EXISTS auto_generate_marksheet_number_trigger ON exam_submissions;

-- Create trigger for insert and update
CREATE TRIGGER auto_generate_marksheet_number_trigger
    BEFORE INSERT OR UPDATE ON public.exam_submissions
    FOR EACH ROW
    EXECUTE FUNCTION public.auto_generate_marksheet_number();

-- Update existing graded submissions that don't have marksheet numbers
UPDATE public.exam_submissions
SET marksheet_number = generate_marksheet_number()
WHERE status = 'graded' AND marksheet_number IS NULL;