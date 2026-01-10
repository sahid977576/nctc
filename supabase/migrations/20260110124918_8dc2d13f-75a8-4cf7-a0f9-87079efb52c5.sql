-- Add offer_price column to courses table
ALTER TABLE public.courses 
ADD COLUMN offer_price numeric DEFAULT NULL;

-- Add comment for clarity
COMMENT ON COLUMN public.courses.offer_price IS 'Discounted price for the course. If NULL, no offer is active. Can be 0 for free courses.';