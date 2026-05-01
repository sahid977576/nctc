
-- Add slug column to courses
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS slug text;

-- Generate slugs - use short name (before parenthesis) or full title
DO $$
DECLARE
  r RECORD;
  base_slug text;
  final_slug text;
  counter integer;
BEGIN
  FOR r IN SELECT id, title FROM public.courses ORDER BY created_at ASC LOOP
    -- Extract short name: text before '(' or use full title
    base_slug := LOWER(TRIM(SPLIT_PART(r.title, '(', 1)));
    -- Remove special chars and replace spaces with hyphens
    base_slug := REGEXP_REPLACE(base_slug, '[^a-z0-9]+', '-', 'g');
    base_slug := TRIM(BOTH '-' FROM base_slug);
    
    -- Check for duplicates
    final_slug := base_slug;
    counter := 1;
    WHILE EXISTS (SELECT 1 FROM public.courses WHERE slug = final_slug AND id != r.id) LOOP
      counter := counter + 1;
      final_slug := base_slug || '-' || counter;
    END LOOP;
    
    UPDATE public.courses SET slug = final_slug WHERE id = r.id;
  END LOOP;
END $$;

-- Make slug unique and not null
ALTER TABLE public.courses ALTER COLUMN slug SET NOT NULL;
ALTER TABLE public.courses ADD CONSTRAINT courses_slug_unique UNIQUE (slug);

-- Create admin_email_logs table
CREATE TABLE public.admin_email_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL,
  recipients jsonb NOT NULL DEFAULT '[]',
  recipient_type text NOT NULL DEFAULT 'custom',
  subject text NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'sent',
  sent_count integer NOT NULL DEFAULT 0,
  failed_count integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_email_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage email logs"
ON public.admin_email_logs
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));
