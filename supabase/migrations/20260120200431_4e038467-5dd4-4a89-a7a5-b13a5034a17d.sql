-- Drop existing restrictive policies (note the trailing space in original names)
DROP POLICY IF EXISTS "Anyone can view certificate templates " ON certificate_templates;
DROP POLICY IF EXISTS "Anyone can view certificate templates" ON certificate_templates;
DROP POLICY IF EXISTS "Admins can manage certificate templates " ON certificate_templates;
DROP POLICY IF EXISTS "Admins can manage certificate templates" ON certificate_templates;
DROP POLICY IF EXISTS "Authenticated users can manage certificate templates" ON certificate_templates;

-- Create permissive policies
CREATE POLICY "Anyone can view certificate templates"
ON certificate_templates FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can manage certificate templates"
ON certificate_templates FOR ALL
USING (auth.uid() IS NOT NULL);