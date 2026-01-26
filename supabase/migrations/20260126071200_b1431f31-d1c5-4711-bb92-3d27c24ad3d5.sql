-- Clear all existing push subscriptions that were created with wrong VAPID key
-- Users will need to re-subscribe with the correct key
DELETE FROM public.push_subscriptions;