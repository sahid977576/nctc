-- Create storage bucket for certificate assets
INSERT INTO storage.buckets (id, name, public)
VALUES ('certificate-assets', 'certificate-assets', true);

-- Allow anyone to view certificate assets (needed for PDF generation)
CREATE POLICY "Anyone can view certificate assets"
ON storage.objects
FOR SELECT
USING (bucket_id = 'certificate-assets');

-- Only admins can upload/update/delete certificate assets
CREATE POLICY "Admins can upload certificate assets"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'certificate-assets' 
  AND has_role(auth.uid(), 'admin'::app_role)
);

CREATE POLICY "Admins can update certificate assets"
ON storage.objects
FOR UPDATE
USING (
  bucket_id = 'certificate-assets' 
  AND has_role(auth.uid(), 'admin'::app_role)
);

CREATE POLICY "Admins can delete certificate assets"
ON storage.objects
FOR DELETE
USING (
  bucket_id = 'certificate-assets' 
  AND has_role(auth.uid(), 'admin'::app_role)
);