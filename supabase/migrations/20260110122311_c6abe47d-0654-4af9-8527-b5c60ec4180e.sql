-- Add signature image URL column to certificate templates
ALTER TABLE public.certificate_templates
ADD COLUMN signature_image_url TEXT DEFAULT NULL;