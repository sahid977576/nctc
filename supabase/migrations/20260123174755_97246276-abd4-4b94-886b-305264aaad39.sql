-- Add image_url column to banners table for promotional images/logos
ALTER TABLE public.banners 
ADD COLUMN image_url text DEFAULT NULL;