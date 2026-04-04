
ALTER TABLE public.payments RENAME COLUMN razorpay_order_id TO cashfree_order_id;
ALTER TABLE public.payments RENAME COLUMN razorpay_payment_id TO cashfree_payment_id;
