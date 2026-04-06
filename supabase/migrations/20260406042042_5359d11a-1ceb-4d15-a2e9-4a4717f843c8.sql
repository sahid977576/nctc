
-- Update the trigger function to also handle admin role
CREATE OR REPLACE FUNCTION public.auto_generate_employee_id()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
BEGIN
    -- Check if this user has teacher or admin role and no employee_id
    IF EXISTS (
        SELECT 1 FROM public.user_roles 
        WHERE user_id = NEW.user_id AND (role = 'teacher' OR role = 'admin')
    ) AND NEW.employee_id IS NULL THEN
        NEW.employee_id := generate_employee_id();
    END IF;
    RETURN NEW;
END;
$function$;

-- Backfill existing admins without employee_id
UPDATE public.profiles p
SET employee_id = generate_employee_id()
WHERE p.employee_id IS NULL
  AND EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = p.user_id AND ur.role = 'admin'
  );
