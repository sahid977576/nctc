import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages, courseId, studentId } = await req.json();

    if (!messages || !Array.isArray(messages)) {
      return new Response(
        JSON.stringify({ error: "Messages array is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    // Fetch course context if courseId is provided
    let courseContext = "";
    if (courseId) {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = createClient(supabaseUrl, supabaseKey);

      // Get course info
      const { data: course } = await supabase
        .from("courses")
        .select("title, description")
        .eq("id", courseId)
        .single();

      // Get modules and lessons
      const { data: modules } = await supabase
        .from("modules")
        .select("title, description, lessons(title, content)")
        .eq("course_id", courseId)
        .eq("is_published", true)
        .order("module_order");

      if (course) {
        courseContext = `Course: ${course.title}\nDescription: ${course.description || "N/A"}\n\n`;
        
        if (modules && modules.length > 0) {
          courseContext += "Course Curriculum:\n";
          modules.forEach((module: any, i: number) => {
            courseContext += `\nModule ${i + 1}: ${module.title}\n`;
            if (module.lessons) {
              module.lessons.forEach((lesson: any, j: number) => {
                courseContext += `  Lesson ${j + 1}: ${lesson.title}\n`;
                if (lesson.content) {
                  // Truncate content to avoid token limits
                  const truncatedContent = lesson.content.substring(0, 500);
                  courseContext += `    Content: ${truncatedContent}${lesson.content.length > 500 ? "..." : ""}\n`;
                }
              });
            }
          });
        }
      }
    }

    const systemPrompt = `You are an AI teaching assistant for an online learning platform. You help students understand their course materials, answer questions about lessons, and provide study guidance.

${courseContext ? `Here is the course context you're helping with:\n${courseContext}\n\n` : ""}

Guidelines:
- Be friendly, encouraging, and supportive
- Explain concepts clearly and simply
- Use examples when helpful
- If asked about content not in the course, acknowledge you don't have that information but offer to help with what you do know
- Encourage students to practice and apply what they learn
- If a student seems confused, offer to break down concepts further
- Keep responses concise but thorough`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          ...messages,
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted. Please add funds to continue." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      throw new Error("Failed to get AI response");
    }

    // Stream the response back
    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });

  } catch (error) {
    console.error("AI Course Chatbot error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
