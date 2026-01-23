-- Add animation speed and rotation speed controls to banners table
ALTER TABLE public.banners 
ADD COLUMN IF NOT EXISTS animation_duration_ms integer NOT NULL DEFAULT 1000,
ADD COLUMN IF NOT EXISTS rotation_interval_ms integer NOT NULL DEFAULT 4000;

-- Add scroll speed control to noticeboard settings (we'll use payment_settings table for global settings)
-- First add noticeboard settings
INSERT INTO public.payment_settings (setting_key, setting_value) 
VALUES 
  ('noticeboard_scroll_speed', '4'),
  ('noticeboard_enabled', 'true')
ON CONFLICT (setting_key) DO NOTHING;

-- Add banner global settings
INSERT INTO public.payment_settings (setting_key, setting_value) 
VALUES 
  ('banner_enabled', 'true')
ON CONFLICT (setting_key) DO NOTHING;