-- Add father_name and date_of_birth to profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS father_name text,
ADD COLUMN IF NOT EXISTS date_of_birth date;

-- Create ID card templates table
CREATE TABLE public.id_card_templates (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL DEFAULT 'Default Template',
  is_default boolean NOT NULL DEFAULT false,
  primary_color text NOT NULL DEFAULT '#1e3a5f',
  secondary_color text NOT NULL DEFAULT '#c9a227',
  header_text text NOT NULL DEFAULT 'NATIONAL COMPUTER TRAINING CENTER',
  footer_text text NOT NULL DEFAULT 'If found, return to NCTC | nctcon6@gmail.com',
  logo_url text,
  show_photo boolean NOT NULL DEFAULT true,
  show_qr_code boolean NOT NULL DEFAULT true,
  show_father_name boolean NOT NULL DEFAULT true,
  show_dob boolean NOT NULL DEFAULT true,
  show_phone boolean NOT NULL DEFAULT true,
  show_course boolean NOT NULL DEFAULT true,
  show_validity boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.id_card_templates ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Anyone can view id card templates"
ON public.id_card_templates
FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can manage id card templates"
ON public.id_card_templates
FOR ALL
USING (auth.uid() IS NOT NULL);

-- Insert default template
INSERT INTO public.id_card_templates (name, is_default)
VALUES ('Default Template', true);