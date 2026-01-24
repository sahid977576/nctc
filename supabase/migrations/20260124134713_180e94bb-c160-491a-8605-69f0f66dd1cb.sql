
-- Create message_groups table for group chats
CREATE TABLE public.message_groups (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    created_by UUID NOT NULL,
    group_type TEXT NOT NULL DEFAULT 'custom', -- 'custom', 'all_students', 'all_teachers', 'course_based'
    course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create group_members table
CREATE TABLE public.group_members (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    group_id UUID NOT NULL REFERENCES public.message_groups(id) ON DELETE CASCADE,
    user_id UUID NOT NULL,
    role TEXT NOT NULL DEFAULT 'member', -- 'admin', 'member'
    joined_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE(group_id, user_id)
);

-- Create group_messages table
CREATE TABLE public.group_messages (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    group_id UUID NOT NULL REFERENCES public.message_groups(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL,
    content TEXT,
    file_url TEXT,
    file_name TEXT,
    file_type TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.message_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_messages ENABLE ROW LEVEL SECURITY;

-- RLS policies for message_groups
CREATE POLICY "Anyone can view groups they are members of"
ON public.message_groups FOR SELECT
USING (
    id IN (SELECT group_id FROM public.group_members WHERE user_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()))
    OR has_role(auth.uid(), 'admin')
);

CREATE POLICY "Admins and teachers can create groups"
ON public.message_groups FOR INSERT
WITH CHECK (
    has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'teacher')
);

CREATE POLICY "Group creators and admins can update groups"
ON public.message_groups FOR UPDATE
USING (
    created_by IN (SELECT id FROM profiles WHERE user_id = auth.uid())
    OR has_role(auth.uid(), 'admin')
);

CREATE POLICY "Group creators and admins can delete groups"
ON public.message_groups FOR DELETE
USING (
    created_by IN (SELECT id FROM profiles WHERE user_id = auth.uid())
    OR has_role(auth.uid(), 'admin')
);

-- RLS policies for group_members
CREATE POLICY "Anyone can view group members of their groups"
ON public.group_members FOR SELECT
USING (
    group_id IN (SELECT group_id FROM public.group_members gm WHERE gm.user_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()))
    OR has_role(auth.uid(), 'admin')
);

CREATE POLICY "Group admins can manage members"
ON public.group_members FOR INSERT
WITH CHECK (
    has_role(auth.uid(), 'admin') 
    OR has_role(auth.uid(), 'teacher')
    OR group_id IN (SELECT group_id FROM public.group_members WHERE user_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()) AND role = 'admin')
);

CREATE POLICY "Group admins can remove members"
ON public.group_members FOR DELETE
USING (
    has_role(auth.uid(), 'admin')
    OR group_id IN (SELECT group_id FROM public.group_members WHERE user_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()) AND role = 'admin')
);

-- RLS policies for group_messages
CREATE POLICY "Group members can view messages"
ON public.group_messages FOR SELECT
USING (
    group_id IN (SELECT group_id FROM public.group_members WHERE user_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()))
    OR has_role(auth.uid(), 'admin')
);

CREATE POLICY "Group members can send messages"
ON public.group_messages FOR INSERT
WITH CHECK (
    group_id IN (SELECT group_id FROM public.group_members WHERE user_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()))
    OR has_role(auth.uid(), 'admin')
);

CREATE POLICY "Users can update own messages"
ON public.group_messages FOR UPDATE
USING (
    sender_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
);

CREATE POLICY "Users can delete own messages or admins"
ON public.group_messages FOR DELETE
USING (
    sender_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
    OR has_role(auth.uid(), 'admin')
);

-- Enable realtime for group messages
ALTER PUBLICATION supabase_realtime ADD TABLE public.group_messages;
