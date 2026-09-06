CREATE TABLE public.promo_subscribers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  source TEXT NOT NULL DEFAULT 'landing_page',
  subscribed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  unsubscribed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
GRANT INSERT ON public.promo_subscribers TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.promo_subscribers TO authenticated;
GRANT ALL ON public.promo_subscribers TO service_role;
ALTER TABLE public.promo_subscribers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can subscribe to promotional emails"
  ON public.promo_subscribers FOR INSERT TO anon, authenticated
  WITH CHECK (is_active = true AND source = 'landing_page');
CREATE POLICY "Admins can view promotional subscribers"
  ON public.promo_subscribers FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can manage promotional subscribers"
  ON public.promo_subscribers FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete promotional subscribers"
  ON public.promo_subscribers FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER update_promo_subscribers_updated_at
  BEFORE UPDATE ON public.promo_subscribers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();