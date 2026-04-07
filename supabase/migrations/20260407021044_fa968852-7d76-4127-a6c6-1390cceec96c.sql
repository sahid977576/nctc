
-- Add referral_code to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS referral_code TEXT UNIQUE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS referred_by UUID REFERENCES public.profiles(id);

-- Auto-generate referral codes for existing profiles
UPDATE public.profiles 
SET referral_code = 'NCTC-' || UPPER(SUBSTRING(MD5(id::text || NOW()::text) FROM 1 FOR 6))
WHERE referral_code IS NULL;

-- Referrals tracking table
CREATE TABLE public.referrals (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  referrer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  referred_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  referrer_role TEXT NOT NULL DEFAULT 'student',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(referrer_id, referred_user_id)
);

ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view referrals" ON public.referrals FOR SELECT USING (true);
CREATE POLICY "Admins can manage all referrals" ON public.referrals FOR ALL USING (has_role(auth.uid(), 'admin'));
CREATE POLICY "System can insert referrals" ON public.referrals FOR INSERT WITH CHECK (true);
CREATE POLICY "System can update referrals" ON public.referrals FOR UPDATE USING (auth.uid() IS NOT NULL);

-- Referral rewards table
CREATE TABLE public.referral_rewards (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  reward_type TEXT NOT NULL DEFAULT 'gift',
  condition_count INTEGER NOT NULL DEFAULT 1,
  target_role TEXT NOT NULL DEFAULT 'all',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.referral_rewards ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active rewards" ON public.referral_rewards FOR SELECT USING (true);
CREATE POLICY "Admins can manage rewards" ON public.referral_rewards FOR ALL USING (has_role(auth.uid(), 'admin'));

-- User referral rewards tracking
CREATE TABLE public.user_referral_rewards (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reward_id UUID NOT NULL REFERENCES public.referral_rewards(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'locked',
  unlocked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, reward_id)
);

ALTER TABLE public.user_referral_rewards ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own rewards" ON public.user_referral_rewards FOR SELECT USING (true);
CREATE POLICY "System can manage user rewards" ON public.user_referral_rewards FOR ALL USING (auth.uid() IS NOT NULL);

-- Referral settings (key-value)
CREATE TABLE public.referral_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  setting_key TEXT NOT NULL UNIQUE,
  setting_value TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.referral_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view referral settings" ON public.referral_settings FOR SELECT USING (true);
CREATE POLICY "Admins can manage referral settings" ON public.referral_settings FOR ALL USING (has_role(auth.uid(), 'admin'));

-- Insert default settings
INSERT INTO public.referral_settings (setting_key, setting_value) VALUES
  ('referral_enabled', 'true'),
  ('referral_message', 'Refer your friends and earn exciting rewards!');

-- Login logs table
CREATE TABLE public.login_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  profile_id UUID REFERENCES public.profiles(id),
  ip_address TEXT,
  device TEXT,
  browser TEXT,
  os TEXT,
  location TEXT,
  login_time TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_new_device BOOLEAN NOT NULL DEFAULT false,
  is_new_ip BOOLEAN NOT NULL DEFAULT false,
  is_first_today BOOLEAN NOT NULL DEFAULT false
);

ALTER TABLE public.login_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own login logs" ON public.login_logs FOR SELECT USING (
  user_id = auth.uid() OR has_role(auth.uid(), 'admin')
);
CREATE POLICY "System can insert login logs" ON public.login_logs FOR INSERT WITH CHECK (true);
CREATE POLICY "Admins can manage login logs" ON public.login_logs FOR ALL USING (has_role(auth.uid(), 'admin'));

-- Create index for performance
CREATE INDEX idx_login_logs_user_id ON public.login_logs(user_id);
CREATE INDEX idx_login_logs_login_time ON public.login_logs(login_time DESC);
CREATE INDEX idx_referrals_referrer ON public.referrals(referrer_id);
CREATE INDEX idx_referrals_referred ON public.referrals(referred_user_id);
CREATE INDEX idx_profiles_referral_code ON public.profiles(referral_code);

-- Function to auto-generate referral code on profile creation
CREATE OR REPLACE FUNCTION public.auto_generate_referral_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
BEGIN
  IF NEW.referral_code IS NULL THEN
    NEW.referral_code := 'NCTC-' || UPPER(SUBSTRING(MD5(NEW.id::text || NOW()::text || random()::text) FROM 1 FOR 6));
  END IF;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER trigger_auto_referral_code
  BEFORE INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_generate_referral_code();

-- Triggers for updated_at
CREATE TRIGGER update_referrals_updated_at BEFORE UPDATE ON public.referrals FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER update_referral_rewards_updated_at BEFORE UPDATE ON public.referral_rewards FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER update_referral_settings_updated_at BEFORE UPDATE ON public.referral_settings FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
