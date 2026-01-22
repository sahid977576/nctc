import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { submissionId } = await req.json();

    if (!submissionId) {
      return new Response(
        JSON.stringify({ error: "Submission ID is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch submission with exam questions
    const { data: submission, error: subError } = await supabase
      .from("exam_submissions")
      .select(`
        id,
        answers,
        score,
        total_marks,
        percentage,
        passed,
        exam_id,
        exams(
          id,
          title,
          courses(title)
        )
      `)
      .eq("id", submissionId)
      .single();

    if (subError || !submission) {
      throw new Error("Submission not found");
    }

    const examData = submission.exams as any;
    const courseData = examData?.courses as any;

    // Fetch exam questions
    const { data: questions } = await supabase
      .from("exam_questions")
      .select("id, question_text, question_type, options, correct_answer, marks")
      .eq("exam_id", submission.exam_id)
      .order("question_order");

    if (!questions || questions.length === 0) {
      throw new Error("No questions found for this exam");
    }

    // Analyze which questions were wrong
    const studentAnswers = submission.answers || {};
    const wrongQuestions: any[] = [];
    const correctQuestions: any[] = [];

    questions.forEach((q: any) => {
      const studentAnswer = studentAnswers[q.id];
      const isCorrect = studentAnswer?.toLowerCase?.()?.trim() === q.correct_answer?.toLowerCase?.()?.trim();
      
      const questionData = {
        questionText: q.question_text,
        questionType: q.question_type,
        options: q.options,
        studentAnswer: studentAnswer || "Not answered",
        correctAnswer: q.correct_answer,
        marks: q.marks
      };

      if (isCorrect) {
        correctQuestions.push(questionData);
      } else {
        wrongQuestions.push(questionData);
      }
    });

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(
        JSON.stringify({ error: "AI service not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const prompt = `You are a patient, encouraging tutor helping a student understand their exam mistakes.

EXAM DETAILS:
- Exam: ${examData?.title || "Exam"}
- Course: ${courseData?.title || "Course"}
- Score: ${submission.score}/${submission.total_marks} (${submission.percentage?.toFixed(1)}%)
- Result: ${submission.passed ? "PASSED" : "FAILED"}

QUESTIONS THE STUDENT GOT WRONG (${wrongQuestions.length}):
${JSON.stringify(wrongQuestions, null, 2)}

QUESTIONS THE STUDENT GOT RIGHT (${correctQuestions.length}):
${JSON.stringify(correctQuestions.slice(0, 3), null, 2)}

For each wrong answer, provide:
1. A clear explanation of why their answer was incorrect
2. Why the correct answer is right
3. A helpful tip or memory trick to remember this concept
4. Related concepts they should review

Be encouraging and supportive. Focus on learning, not criticism.

Return as JSON:
{
  "overallFeedback": "Encouraging summary of their performance",
  "strengths": ["Areas where they did well"],
  "areasToImprove": ["Topics needing more study"],
  "explanations": [
    {
      "question": "The question text",
      "yourAnswer": "What they answered",
      "correctAnswer": "The right answer",
      "whyWrong": "Explanation of their mistake",
      "whyCorrect": "Why the correct answer is right",
      "studyTip": "Memory trick or study suggestion",
      "relatedTopics": ["Topics to review"]
    }
  ],
  "studyPlan": "Suggested next steps for improvement",
  "encouragement": "Motivational closing message"
}`;

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: "You are a supportive educational tutor. Always respond with valid JSON." },
          { role: "user", content: prompt }
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!aiResponse.ok) {
      throw new Error("Failed to generate tutor response");
    }

    const aiData = await aiResponse.json();
    const content = aiData.choices?.[0]?.message?.content || "";

    let tutorResponse;
    try {
      tutorResponse = JSON.parse(content);
    } catch {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        tutorResponse = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error("Failed to parse tutor response");
      }
    }

    return new Response(
      JSON.stringify({
        ...tutorResponse,
        examTitle: examData?.title,
        courseName: courseData?.title,
        score: submission.score,
        totalMarks: submission.total_marks,
        percentage: submission.percentage,
        passed: submission.passed,
        totalQuestions: questions.length,
        correctCount: correctQuestions.length,
        wrongCount: wrongQuestions.length
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Failed to analyze exam" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
