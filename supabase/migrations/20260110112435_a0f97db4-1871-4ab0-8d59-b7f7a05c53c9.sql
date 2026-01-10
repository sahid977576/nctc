-- Create exam status enum
CREATE TYPE public.exam_status AS ENUM ('draft', 'published', 'closed');

-- Create exam submission status enum
CREATE TYPE public.submission_status AS ENUM ('in_progress', 'submitted', 'graded');

-- Create certificate status enum
CREATE TYPE public.certificate_status AS ENUM ('pending', 'issued', 'revoked');

-- Create exams table
CREATE TABLE public.exams (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    duration_minutes INTEGER NOT NULL DEFAULT 60,
    total_marks INTEGER NOT NULL DEFAULT 100,
    passing_marks INTEGER NOT NULL DEFAULT 40,
    status exam_status NOT NULL DEFAULT 'draft',
    start_date TIMESTAMP WITH TIME ZONE,
    end_date TIMESTAMP WITH TIME ZONE,
    created_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create exam questions table
CREATE TABLE public.exam_questions (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
    question_text TEXT NOT NULL,
    question_type TEXT NOT NULL DEFAULT 'multiple_choice', -- multiple_choice, true_false, short_answer
    options JSONB, -- For multiple choice questions
    correct_answer TEXT NOT NULL,
    marks INTEGER NOT NULL DEFAULT 1,
    question_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create exam submissions table (student results)
CREATE TABLE public.exam_submissions (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    answers JSONB, -- Student's answers
    score INTEGER,
    total_marks INTEGER,
    percentage NUMERIC(5,2),
    passed BOOLEAN,
    status submission_status NOT NULL DEFAULT 'in_progress',
    started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    submitted_at TIMESTAMP WITH TIME ZONE,
    graded_at TIMESTAMP WITH TIME ZONE,
    graded_by UUID REFERENCES public.profiles(id),
    feedback TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE(exam_id, student_id)
);

-- Create certificates table
CREATE TABLE public.certificates (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    certificate_number TEXT NOT NULL UNIQUE,
    issue_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    status certificate_status NOT NULL DEFAULT 'pending',
    grade TEXT, -- A, B, C, etc.
    final_score NUMERIC(5,2),
    issued_by UUID REFERENCES public.profiles(id),
    revoked_at TIMESTAMP WITH TIME ZONE,
    revoked_reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE(student_id, course_id)
);

-- Create sequence for certificate numbers
CREATE SEQUENCE IF NOT EXISTS public.certificate_seq START 1;

-- Create function to generate certificate number
CREATE OR REPLACE FUNCTION public.generate_certificate_number()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    seq_num INTEGER;
    cert_no TEXT;
BEGIN
    seq_num := nextval('public.certificate_seq');
    cert_no := 'NCTC-CERT-' || EXTRACT(YEAR FROM NOW())::TEXT || '-' || LPAD(seq_num::TEXT, 5, '0');
    RETURN cert_no;
END;
$$;

-- Enable RLS on all tables
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;

-- RLS Policies for exams table
CREATE POLICY "Admins can manage all exams"
ON public.exams FOR ALL
USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Teachers can manage exams for their courses"
ON public.exams FOR ALL
USING (
    course_id IN (
        SELECT c.id FROM courses c
        WHERE c.teacher_id IN (
            SELECT p.id FROM profiles p WHERE p.user_id = auth.uid()
        )
    )
);

CREATE POLICY "Students can view published exams for enrolled courses"
ON public.exams FOR SELECT
USING (
    status = 'published' AND
    course_id IN (
        SELECT e.course_id FROM enrollments e
        WHERE e.student_id IN (
            SELECT p.id FROM profiles p WHERE p.user_id = auth.uid()
        )
        AND e.status = 'active'
    )
);

-- RLS Policies for exam_questions table
CREATE POLICY "Admins can manage all questions"
ON public.exam_questions FOR ALL
USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Teachers can manage questions for their exams"
ON public.exam_questions FOR ALL
USING (
    exam_id IN (
        SELECT ex.id FROM exams ex
        WHERE ex.course_id IN (
            SELECT c.id FROM courses c
            WHERE c.teacher_id IN (
                SELECT p.id FROM profiles p WHERE p.user_id = auth.uid()
            )
        )
    )
);

CREATE POLICY "Students can view questions for published exams they have access to"
ON public.exam_questions FOR SELECT
USING (
    exam_id IN (
        SELECT ex.id FROM exams ex
        WHERE ex.status = 'published'
        AND ex.course_id IN (
            SELECT en.course_id FROM enrollments en
            WHERE en.student_id IN (
                SELECT p.id FROM profiles p WHERE p.user_id = auth.uid()
            )
            AND en.status = 'active'
        )
    )
);

-- RLS Policies for exam_submissions table
CREATE POLICY "Admins can manage all submissions"
ON public.exam_submissions FOR ALL
USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Teachers can view and grade submissions for their exams"
ON public.exam_submissions FOR ALL
USING (
    exam_id IN (
        SELECT ex.id FROM exams ex
        WHERE ex.course_id IN (
            SELECT c.id FROM courses c
            WHERE c.teacher_id IN (
                SELECT p.id FROM profiles p WHERE p.user_id = auth.uid()
            )
        )
    )
);

CREATE POLICY "Students can manage their own submissions"
ON public.exam_submissions FOR ALL
USING (
    student_id IN (
        SELECT p.id FROM profiles p WHERE p.user_id = auth.uid()
    )
);

-- RLS Policies for certificates table
CREATE POLICY "Admins can manage all certificates"
ON public.certificates FOR ALL
USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Teachers can view certificates for their courses"
ON public.certificates FOR SELECT
USING (
    course_id IN (
        SELECT c.id FROM courses c
        WHERE c.teacher_id IN (
            SELECT p.id FROM profiles p WHERE p.user_id = auth.uid()
        )
    )
);

CREATE POLICY "Students can view their own certificates"
ON public.certificates FOR SELECT
USING (
    student_id IN (
        SELECT p.id FROM profiles p WHERE p.user_id = auth.uid()
    )
);

-- Create triggers for updated_at
CREATE TRIGGER update_exams_updated_at
    BEFORE UPDATE ON public.exams
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER update_exam_questions_updated_at
    BEFORE UPDATE ON public.exam_questions
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER update_exam_submissions_updated_at
    BEFORE UPDATE ON public.exam_submissions
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER update_certificates_updated_at
    BEFORE UPDATE ON public.certificates
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();