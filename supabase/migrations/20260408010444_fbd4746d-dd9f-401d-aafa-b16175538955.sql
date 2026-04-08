
-- Add referral course commissions table
CREATE TABLE public.referral_course_commissions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  commission_amount numeric NOT NULL DEFAULT 0,
  commission_type text NOT NULL DEFAULT 'fixed',
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(course_id)
);

ALTER TABLE public.referral_course_commissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage commissions" ON public.referral_course_commissions FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Anyone can view commissions" ON public.referral_course_commissions FOR SELECT USING (true);

CREATE TRIGGER update_referral_course_commissions_updated_at
  BEFORE UPDATE ON public.referral_course_commissions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Add discount_applied to referrals
ALTER TABLE public.referrals ADD COLUMN IF NOT EXISTS discount_applied boolean DEFAULT false;
ALTER TABLE public.referrals ADD COLUMN IF NOT EXISTS course_id uuid REFERENCES public.courses(id);

-- Indexes for login_logs performance
CREATE INDEX IF NOT EXISTS idx_login_logs_user_id ON public.login_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_login_logs_login_time ON public.login_logs(login_time DESC);
CREATE INDEX IF NOT EXISTS idx_login_logs_profile_id ON public.login_logs(profile_id);
