-- Create a security definer function to check group membership without recursion
CREATE OR REPLACE FUNCTION public.is_group_member(_user_id uuid, _group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.group_members gm
    INNER JOIN public.profiles p ON p.id = gm.user_id
    WHERE gm.group_id = _group_id
      AND p.user_id = _user_id
  )
$$;

-- Create a security definer function to check if user is group admin
CREATE OR REPLACE FUNCTION public.is_group_admin(_user_id uuid, _group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.group_members gm
    INNER JOIN public.profiles p ON p.id = gm.user_id
    WHERE gm.group_id = _group_id
      AND p.user_id = _user_id
      AND gm.role = 'admin'
  )
$$;

-- Create function to get user's profile id
CREATE OR REPLACE FUNCTION public.get_profile_id(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.profiles WHERE user_id = _user_id LIMIT 1
$$;

-- Drop existing problematic policies on group_members
DROP POLICY IF EXISTS "Anyone can view group members of their groups" ON public.group_members;
DROP POLICY IF EXISTS "Group admins can manage members" ON public.group_members;
DROP POLICY IF EXISTS "Group admins can remove members" ON public.group_members;

-- Create new non-recursive policies for group_members
CREATE POLICY "Users can view group members"
ON public.group_members
FOR SELECT
USING (
  public.is_group_member(auth.uid(), group_id) 
  OR public.has_role(auth.uid(), 'admin')
);

CREATE POLICY "Admins and group admins can insert members"
ON public.group_members
FOR INSERT
WITH CHECK (
  public.has_role(auth.uid(), 'admin') 
  OR public.has_role(auth.uid(), 'teacher')
  OR public.is_group_admin(auth.uid(), group_id)
);

CREATE POLICY "Admins and group admins can delete members"
ON public.group_members
FOR DELETE
USING (
  public.has_role(auth.uid(), 'admin') 
  OR public.is_group_admin(auth.uid(), group_id)
);