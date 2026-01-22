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
    const { action, studentId, assignmentId, answers } = await req.json();

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("AI service not configured");
    }

    if (action === "generate") {
      console.log("Generating assignment for student:", studentId);
      
      // Get student's active enrollment
      const { data: enrollments, error: enrollError } = await supabase
        .from("enrollments")
        .select("id, course_id")
        .eq("student_id", studentId)
        .eq("status", "active");

      console.log("Enrollments found:", enrollments?.length, "Error:", enrollError?.message);

      if (!enrollments || enrollments.length === 0) {
        return new Response(
          JSON.stringify({ error: "No active enrollment found. Please enroll in a course first." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Use the first active enrollment
      const enrollment = enrollments[0];
      
      // Fetch course with modules and lessons separately to avoid relationship ambiguity
      const { data: course, error: courseError } = await supabase
        .from("courses")
        .select("id, title")
        .eq("id", enrollment.course_id)
        .single();

      if (courseError || !course) {
        console.log("Course fetch error:", courseError?.message);
        return new Response(
          JSON.stringify({ error: "Course not found." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Fetch modules for the course
      const { data: modules, error: modulesError } = await supabase
        .from("modules")
        .select("id, title")
        .eq("course_id", course.id);

      if (modulesError || !modules || modules.length === 0) {
        console.log("Modules fetch error:", modulesError?.message);
        return new Response(
          JSON.stringify({ error: "No modules found in this course." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Fetch lessons for all modules
      const moduleIds = modules.map(m => m.id);
      const { data: lessons, error: lessonsError } = await supabase
        .from("lessons")
        .select("id, title, content, module_id")
        .in("module_id", moduleIds);

      if (lessonsError) {
        console.log("Lessons fetch error:", lessonsError?.message);
      }

      // Check if assignment already exists for today
      const today = new Date().toISOString().split("T")[0];
      const { data: existing } = await supabase
        .from("daily_assignments")
        .select("id")
        .eq("student_id", studentId)
        .eq("assignment_date", today)
        .single();

      if (existing) {
        return new Response(
          JSON.stringify({ message: "Assignment already exists for today", assignmentId: existing.id }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Build lessons with module titles
      console.log("Course:", course?.title, "Modules:", modules?.length);
      
      const allLessons: any[] = [];
      const moduleMap = new Map(modules.map(m => [m.id, m.title]));
      
      lessons?.forEach((l: any) => {
        if (l.content) {
          allLessons.push({ ...l, moduleTitle: moduleMap.get(l.module_id) || "Unknown Module" });
        }
      });

      console.log("Lessons with content found:", allLessons.length);

      if (allLessons.length === 0) {
        return new Response(
          JSON.stringify({ error: "No lesson content available. Please ask your teacher to add lesson content to the course." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const randomLesson = allLessons[Math.floor(Math.random() * allLessons.length)];

      // Generate questions using AI
      const prompt = `Generate 5 practice questions based on this lesson content for a daily assignment.

LESSON: ${randomLesson.title}
MODULE: ${randomLesson.moduleTitle}
CONTENT: ${randomLesson.content?.substring(0, 4000)}

Create a mix of question types:
- 3 multiple choice questions (4 options each)
- 1 true/false question
- 1 short answer question

Return as JSON:
{
  "questions": [
    {
      "id": 1,
      "type": "multiple_choice",
      "question": "Question text",
      "options": ["A", "B", "C", "D"],
      "correctAnswer": "The correct option",
      "points": 20
    },
    {
      "id": 2,
      "type": "true_false",
      "question": "Statement to evaluate",
      "correctAnswer": "True" or "False",
      "points": 20
    },
    {
      "id": 3,
      "type": "short_answer",
      "question": "Question requiring brief answer",
      "correctAnswer": "Expected answer keywords",
      "points": 20
    }
  ]
}`;

      const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
        },
        body: JSON.stringify({
          model: "google/gemini-3-flash-preview",
          messages: [
            { role: "system", content: "You are an educational quiz generator. Always return valid JSON." },
            { role: "user", content: prompt },
          ],
          response_format: { type: "json_object" },
        }),
      });

      if (!aiResponse.ok) throw new Error("Failed to generate questions");

      const aiData = await aiResponse.json();
      let questions;
      try {
        questions = JSON.parse(aiData.choices?.[0]?.message?.content || "{}");
      } catch {
        throw new Error("Failed to parse AI response");
      }

      // Save assignment to database
      const { data: assignment, error: insertError } = await supabase
        .from("daily_assignments")
        .insert({
          student_id: studentId,
          course_id: course.id,
          lesson_id: randomLesson.id,
          questions: questions.questions,
          max_score: 100,
        })
        .select()
        .single();

      if (insertError) throw insertError;

      return new Response(
        JSON.stringify({ assignment, lessonTitle: randomLesson.title }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );

    } else if (action === "grade") {
      // Fetch assignment
      const { data: assignment } = await supabase
        .from("daily_assignments")
        .select("*, lessons(title, content)")
        .eq("id", assignmentId)
        .single();

      if (!assignment) {
        throw new Error("Assignment not found");
      }

      // Grade using AI
      const gradePrompt = `Grade these student answers for a daily assignment.

QUESTIONS AND CORRECT ANSWERS:
${JSON.stringify(assignment.questions, null, 2)}

STUDENT ANSWERS:
${JSON.stringify(answers, null, 2)}

For each question:
1. Compare student answer to correct answer
2. Award full points for correct answers
3. For short answers, award partial credit if answer is partially correct

Return as JSON:
{
  "totalScore": number (0-100),
  "questionResults": [
    {
      "questionId": 1,
      "studentAnswer": "what they answered",
      "isCorrect": true/false,
      "pointsAwarded": number,
      "feedback": "Brief explanation"
    }
  ],
  "overallFeedback": "Encouraging summary of performance",
  "areasToReview": ["Topics that need more study"]
}`;

      const gradeResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
        },
        body: JSON.stringify({
          model: "google/gemini-3-flash-preview",
          messages: [
            { role: "system", content: "You are a fair grading assistant. Always return valid JSON." },
            { role: "user", content: gradePrompt },
          ],
          response_format: { type: "json_object" },
        }),
      });

      if (!gradeResponse.ok) throw new Error("Failed to grade assignment");

      const gradeData = await gradeResponse.json();
      let result;
      try {
        result = JSON.parse(gradeData.choices?.[0]?.message?.content || "{}");
      } catch {
        throw new Error("Failed to parse grading response");
      }

      // Update assignment with grades
      const { error: updateError } = await supabase
        .from("daily_assignments")
        .update({
          answers: { studentAnswers: answers, gradeResult: result },
          ai_score: result.totalScore,
          ai_feedback: result.overallFeedback,
          status: "completed",
          completed_at: new Date().toISOString(),
        })
        .eq("id", assignmentId);

      if (updateError) throw updateError;

      return new Response(
        JSON.stringify(result),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ error: "Invalid action" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
