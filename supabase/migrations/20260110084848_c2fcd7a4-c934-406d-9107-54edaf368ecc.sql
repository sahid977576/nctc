-- Allow anyone (including unauthenticated users) to view active courses
CREATE POLICY "Anyone can view active courses" 
ON public.courses 
FOR SELECT 
USING (is_active = true);