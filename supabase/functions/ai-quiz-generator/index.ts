import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { lessonTitle, lessonContent, difficulty = "medium", questionCount = 10 } = await req.json();

    if (!lessonTitle || !lessonContent) {
      return new Response(
        JSON.stringify({ error: "Lesson title and content are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const systemPrompt = `You are an expert educational quiz generator. Create a comprehensive practice quiz based on the lesson content provided.

Generate exactly ${questionCount} questions at ${difficulty} difficulty level.
Mix question types for variety:
- Multiple choice (60% of questions)
- True/False (20% of questions) 
- Fill in the blank (20% of questions)

For each question:
1. Make questions directly relevant to the lesson content
2. Ensure correct answers are accurate
3. For multiple choice, provide 4 plausible options
4. Include a brief explanation for each answer

Return your response as a valid JSON object:
{
  "quizTitle": "Quiz title based on lesson",
  "questions": [
    {
      "id": 1,
      "type": "multiple_choice" | "true_false" | "fill_blank",
      "question": "Question text",
      "options": ["A", "B", "C", "D"] (only for multiple_choice),
      "correctAnswer": "The correct answer",
      "explanation": "Why this is correct",
      "points": 1
    }
  ],
  "totalPoints": total points,
  "passingScore": 60% of total points
}`;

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
          { role: "user", content: `Lesson Title: ${lessonTitle}\n\nLesson Content:\n${lessonContent.substring(0, 8000)}` },
        ],
        response_format: { type: "json_object" },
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
          JSON.stringify({ error: "AI credits exhausted. Please try again later." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      throw new Error("Failed to generate quiz");
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error("No response from AI");
    }

    let quiz;
    try {
      quiz = JSON.parse(content);
    } catch {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        quiz = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error("Failed to parse quiz response");
      }
    }

    return new Response(
      JSON.stringify(quiz),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("AI Quiz Generator error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
