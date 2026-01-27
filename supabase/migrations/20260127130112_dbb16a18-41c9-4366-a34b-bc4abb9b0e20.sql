-- Add UPDATE policy for push_subscriptions so users can refresh their subscriptions
CREATE POLICY "Users can update own subscriptions" 
ON public.push_subscriptions 
FOR UPDATE 
USING (user_id = auth.uid());

-- Also add upsert support by adding unique constraint if not exists
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'push_subscriptions_user_id_endpoint_key'
  ) THEN
    ALTER TABLE public.push_subscriptions 
    ADD CONSTRAINT push_subscriptions_user_id_endpoint_key UNIQUE (user_id, endpoint);
  END IF;
END $$;