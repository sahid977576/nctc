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
    const { studentId } = await req.json();

    if (!studentId) {
      return new Response(
        JSON.stringify({ error: "Student ID is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch student's current enrollments
    const { data: enrollments } = await supabase
      .from("enrollments")
      .select("course_id, status, course:courses(id, title, description)")
      .eq("student_id", studentId);

    const enrolledCourseIds = enrollments?.map(e => e.course_id) || [];

    // Fetch student's progress
    const { data: progress } = await supabase
      .from("student_progress")
      .select("lesson_id, completed, progress_percentage, lesson:lessons(module_id, module:modules(course_id))")
      .eq("student_id", studentId);

    // Calculate completion rates per course
    const courseProgress: Record<string, { completed: number; total: number }> = {};
    progress?.forEach(p => {
      const courseId = (p.lesson as any)?.module?.course_id;
      if (courseId) {
        if (!courseProgress[courseId]) {
          courseProgress[courseId] = { completed: 0, total: 0 };
        }
        courseProgress[courseId].total++;
        if (p.completed) courseProgress[courseId].completed++;
      }
    });

    // Fetch all available courses not enrolled
    const { data: availableCourses } = await supabase
      .from("courses")
      .select("id, title, description, duration_months, price, offer_price")
      .eq("is_active", true)
      .not("id", "in", `(${enrolledCourseIds.length > 0 ? enrolledCourseIds.join(",") : "00000000-0000-0000-0000-000000000000"})`);

    // Fetch exam results for interests analysis
    const { data: examResults } = await supabase
      .from("exam_submissions")
      .select("score, total_marks, passed, exam:exams(title, course_id)")
      .eq("student_id", studentId)
      .eq("status", "graded");

    // Build context for AI
    const enrolledCourseTitles = enrollments?.map(e => (e.course as any)?.title).filter(Boolean) || [];
    const completedCourses = Object.entries(courseProgress)
      .filter(([_, p]) => p.total > 0 && p.completed / p.total >= 0.8)
      .map(([id]) => enrollments?.find(e => e.course_id === id)?.course)
      .filter(Boolean);

    const performanceData = examResults?.map(r => ({
      exam: (r.exam as any)?.title,
      score: r.score,
      total: r.total_marks,
      passed: r.passed
    })) || [];

    const prompt = `You are an educational course recommendation AI. Based on the student's learning history, recommend courses they should take next.

STUDENT DATA:
- Currently enrolled in: ${enrolledCourseTitles.join(", ") || "No courses yet"}
- Courses nearly/fully completed: ${completedCourses.map((c: any) => c?.title).join(", ") || "None yet"}
- Exam performance: ${performanceData.length > 0 ? JSON.stringify(performanceData) : "No exams taken yet"}

AVAILABLE COURSES TO RECOMMEND:
${availableCourses?.map(c => `- ${c.title}: ${c.description || "No description"}`).join("\n") || "No additional courses available"}

Based on this data, provide personalized course recommendations. Consider:
1. Natural progression from completed courses
2. Areas where the student shows strength (high exam scores)
3. Complementary skills to their current learning path
4. Beginner-friendly options if they're new

Respond with a JSON object in this exact format:
{
  "recommendations": [
    {
      "courseId": "uuid-of-course",
      "courseTitle": "Course Title",
      "reason": "Brief personalized reason why this course is recommended",
      "priority": "high" | "medium" | "low"
    }
  ],
  "learningPathSuggestion": "A brief suggestion about their overall learning path"
}

Only recommend from the available courses list. If no courses are available, return empty recommendations array.`;

    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!lovableApiKey) {
      return new Response(
        JSON.stringify({ error: "AI service not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const aiResponse = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${lovableApiKey}`,
        "HTTP-Referer": "https://lovable.dev",
        "X-Title": "NCTC Course Recommendations",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: "You are an educational AI that provides course recommendations. Always respond with valid JSON." },
          { role: "user", content: prompt }
        ],
        temperature: 0.7,
        max_tokens: 1024,
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error("AI API error:", errorText);
      return new Response(
        JSON.stringify({ error: "Failed to generate recommendations" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const aiData = await aiResponse.json();
    const content = aiData.choices?.[0]?.message?.content || "";

    // Parse the JSON response
    let recommendations;
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        recommendations = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error("No JSON found");
      }
    } catch {
      recommendations = {
        recommendations: [],
        learningPathSuggestion: "Continue exploring our course catalog to find courses that match your interests."
      };
    }

    // Enrich recommendations with course data
    const enrichedRecommendations = recommendations.recommendations?.map((rec: any) => {
      const course = availableCourses?.find(c => c.id === rec.courseId || c.title === rec.courseTitle);
      return {
        ...rec,
        course: course || null
      };
    }).filter((rec: any) => rec.course) || [];

    return new Response(
      JSON.stringify({
        recommendations: enrichedRecommendations,
        learningPathSuggestion: recommendations.learningPathSuggestion,
        availableCourses: availableCourses || []
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
