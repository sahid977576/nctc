-- Create course_messages table for chat between teachers and students
CREATE TABLE public.course_messages (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.course_messages ENABLE ROW LEVEL SECURITY;

-- Create permissive RLS policies (matching project pattern)
CREATE POLICY "Anyone can view course messages" 
ON public.course_messages 
FOR SELECT 
USING (true);

CREATE POLICY "Authenticated users can send messages" 
ON public.course_messages 
FOR INSERT 
TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Users can update own messages" 
ON public.course_messages 
FOR UPDATE 
TO authenticated
USING (sender_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));

CREATE POLICY "Users can delete own messages" 
ON public.course_messages 
FOR DELETE 
TO authenticated
USING (sender_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));

-- Create index for faster queries
CREATE INDEX idx_course_messages_course_id ON public.course_messages(course_id);
CREATE INDEX idx_course_messages_created_at ON public.course_messages(created_at DESC);

-- Enable realtime for messages
ALTER PUBLICATION supabase_realtime ADD TABLE public.course_messages;

-- Create trigger for updated_at
CREATE TRIGGER update_course_messages_updated_at
BEFORE UPDATE ON public.course_messages
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();