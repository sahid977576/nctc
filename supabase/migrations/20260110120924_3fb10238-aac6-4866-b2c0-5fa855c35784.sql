-- Create function to update timestamps if it doesn't exist
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create certificate_templates table for admin customization
CREATE TABLE public.certificate_templates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL DEFAULT 'Default Template',
  is_default BOOLEAN NOT NULL DEFAULT false,
  primary_color TEXT NOT NULL DEFAULT '#1e3a5f',
  secondary_color TEXT NOT NULL DEFAULT '#c9a227',
  accent_color TEXT NOT NULL DEFAULT '#2d5a87',
  font_family TEXT NOT NULL DEFAULT 'Times',
  header_text TEXT NOT NULL DEFAULT 'National Computer Training Centre',
  subheader_text TEXT NOT NULL DEFAULT 'Certificate of Completion',
  footer_text TEXT NOT NULL DEFAULT 'This certificate is awarded in recognition of successful completion of the course requirements.',
  signature_title TEXT NOT NULL DEFAULT 'Director',
  show_qr_code BOOLEAN NOT NULL DEFAULT true,
  show_grade BOOLEAN NOT NULL DEFAULT true,
  show_score BOOLEAN NOT NULL DEFAULT true,
  logo_url TEXT,
  background_style TEXT NOT NULL DEFAULT 'classic',
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.certificate_templates ENABLE ROW LEVEL SECURITY;

-- Only admins can manage templates
CREATE POLICY "Admins can manage certificate templates"
ON public.certificate_templates
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- Anyone can view templates (needed for PDF generation)
CREATE POLICY "Anyone can view certificate templates"
ON public.certificate_templates
FOR SELECT
USING (true);

-- Create trigger for updated_at
CREATE TRIGGER update_certificate_templates_updated_at
BEFORE UPDATE ON public.certificate_templates
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default template
INSERT INTO public.certificate_templates (name, is_default)
VALUES ('Default Template', true);