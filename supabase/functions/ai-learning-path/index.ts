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
    const { studentId, goals, availableHoursPerWeek, targetCompletionWeeks } = await req.json();

    if (!studentId) {
      return new Response(
        JSON.stringify({ error: "Student ID is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch student's enrollments with course and module data
    const { data: enrollments } = await supabase
      .from("enrollments")
      .select(`
        id,
        status,
        course:courses(
          id,
          title,
          duration_months,
          modules(
            id,
            title,
            module_order,
            lessons(id, title, duration_minutes, lesson_order)
          )
        )
      `)
      .eq("student_id", studentId)
      .eq("status", "active");

    // Fetch student's current progress
    const { data: progress } = await supabase
      .from("student_progress")
      .select("lesson_id, completed, progress_percentage")
      .eq("student_id", studentId);

    const completedLessonIds = new Set(
      progress?.filter(p => p.completed).map(p => p.lesson_id) || []
    );

    // Build course content summary
    const courseData = enrollments?.map((e: any) => {
      const course = e.course;
      const modules = course?.modules?.sort((a: any, b: any) => a.module_order - b.module_order) || [];
      
      let totalLessons = 0;
      let completedLessons = 0;
      let totalMinutes = 0;
      let remainingMinutes = 0;

      modules.forEach((m: any) => {
        const lessons = m.lessons?.sort((a: any, b: any) => a.lesson_order - b.lesson_order) || [];
        lessons.forEach((l: any) => {
          totalLessons++;
          totalMinutes += l.duration_minutes || 15;
          if (completedLessonIds.has(l.id)) {
            completedLessons++;
          } else {
            remainingMinutes += l.duration_minutes || 15;
          }
        });
      });

      return {
        courseId: course?.id,
        title: course?.title,
        totalLessons,
        completedLessons,
        totalMinutes,
        remainingMinutes,
        modules: modules.map((m: any) => ({
          title: m.title,
          lessons: m.lessons?.map((l: any) => ({
            id: l.id,
            title: l.title,
            duration: l.duration_minutes || 15,
            completed: completedLessonIds.has(l.id)
          }))
        }))
      };
    }) || [];

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(
        JSON.stringify({ error: "AI service not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const prompt = `You are a personalized learning coach. Create a detailed study schedule for a student.

STUDENT CONTEXT:
- Learning Goals: ${goals || "Complete enrolled courses efficiently"}
- Available Study Time: ${availableHoursPerWeek || 10} hours per week
- Target Completion: ${targetCompletionWeeks || 12} weeks

ENROLLED COURSES & PROGRESS:
${JSON.stringify(courseData, null, 2)}

Create a personalized learning path that:
1. Prioritizes completing current modules before moving to new ones
2. Distributes lessons evenly across available study days
3. Accounts for lesson duration and recommends breaks
4. Sets realistic weekly milestones
5. Includes review sessions for completed topics

Return as JSON:
{
  "weeklySchedule": [
    {
      "week": 1,
      "theme": "Week focus theme",
      "dailyPlan": [
        {
          "day": "Monday",
          "studyMinutes": 60,
          "lessons": [
            {
              "courseTitle": "Course name",
              "lessonTitle": "Lesson name",
              "duration": 30,
              "lessonId": "uuid"
            }
          ],
          "tips": "Study tip for the day"
        }
      ],
      "weeklyGoal": "What to accomplish this week",
      "reviewTopics": ["Topics to review"]
    }
  ],
  "totalStudyHours": number,
  "estimatedCompletionDate": "YYYY-MM-DD",
  "motivationalMessage": "Encouraging message",
  "keyMilestones": [
    { "week": 2, "milestone": "Complete Module 1" }
  ]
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
          { role: "system", content: "You are an educational planning AI. Always respond with valid JSON." },
          { role: "user", content: prompt }
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!aiResponse.ok) {
      throw new Error("Failed to generate learning path");
    }

    const aiData = await aiResponse.json();
    const content = aiData.choices?.[0]?.message?.content || "";

    let learningPath;
    try {
      learningPath = JSON.parse(content);
    } catch {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        learningPath = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error("Failed to parse learning path");
      }
    }

    return new Response(
      JSON.stringify({
        ...learningPath,
        courseProgress: courseData
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({ error: "Failed to generate learning path" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
