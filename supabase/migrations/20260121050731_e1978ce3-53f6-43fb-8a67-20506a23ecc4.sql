-- Add unique constraint on live_class_attendees for upsert to work
ALTER TABLE public.live_class_attendees
ADD CONSTRAINT unique_live_class_student UNIQUE (live_class_id, student_id);