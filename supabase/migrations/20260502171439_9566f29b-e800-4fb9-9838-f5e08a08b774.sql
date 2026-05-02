
-- Co-admin permissions table
CREATE TABLE public.co_admin_permissions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  section_key TEXT NOT NULL,
  can_access BOOLEAN NOT NULL DEFAULT false,
  can_edit BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, section_key)
);

ALTER TABLE public.co_admin_permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage co_admin_permissions"
  ON public.co_admin_permissions FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Co-admins can view own permissions"
  ON public.co_admin_permissions FOR SELECT
  USING (user_id = auth.uid());

CREATE TRIGGER update_co_admin_permissions_updated_at
  BEFORE UPDATE ON public.co_admin_permissions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Student documents table
CREATE TABLE public.student_documents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id UUID NOT NULL,
  document_type TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  uploaded_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  verified_by UUID,
  verified_at TIMESTAMP WITH TIME ZONE,
  rejection_reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(profile_id, document_type)
);

ALTER TABLE public.student_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students can view own documents"
  ON public.student_documents FOR SELECT
  USING (
    profile_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
    OR has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'co_admin'::app_role)
  );

CREATE POLICY "Students can upload own documents"
  ON public.student_documents FOR INSERT
  WITH CHECK (
    profile_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
    OR has_role(auth.uid(), 'admin'::app_role)
  );

CREATE POLICY "Students and admins can update documents"
  ON public.student_documents FOR UPDATE
  USING (
    profile_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
    OR has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'co_admin'::app_role)
  );

CREATE POLICY "Admins can delete documents"
  ON public.student_documents FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_student_documents_updated_at
  BEFORE UPDATE ON public.student_documents
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Storage bucket for student documents
INSERT INTO storage.buckets (id, name, public) VALUES ('student-documents', 'student-documents', false);

CREATE POLICY "Students can upload own docs to storage"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'student-documents' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can view student docs in storage"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'student-documents' AND (
    auth.uid()::text = (storage.foldername(name))[1]
    OR has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'co_admin'::app_role)
  ));

CREATE POLICY "Students can update own docs in storage"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'student-documents' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Admins can delete student docs in storage"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'student-documents' AND has_role(auth.uid(), 'admin'::app_role));
