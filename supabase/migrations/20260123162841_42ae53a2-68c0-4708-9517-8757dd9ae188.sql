-- Create table for tracking student study plan milestones
CREATE TABLE public.study_plan_milestones (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    target_date TEXT NOT NULL,
    criteria TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create index for faster lookups
CREATE INDEX idx_study_plan_milestones_student ON public.study_plan_milestones(student_id);
CREATE INDEX idx_study_plan_milestones_status ON public.study_plan_milestones(student_id, status);

-- Enable RLS
ALTER TABLE public.study_plan_milestones ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Students can view their own milestones"
ON public.study_plan_milestones
FOR SELECT
USING (student_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Students can update their own milestones"
ON public.study_plan_milestones
FOR UPDATE
USING (student_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "System can insert milestones"
ON public.study_plan_milestones
FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "System can delete milestones"
ON public.study_plan_milestones
FOR DELETE
USING (student_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Add trigger for updated_at
CREATE TRIGGER update_study_plan_milestones_updated_at
BEFORE UPDATE ON public.study_plan_milestones
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Enable realtime for milestone updates
ALTER PUBLICATION supabase_realtime ADD TABLE public.study_plan_milestones;