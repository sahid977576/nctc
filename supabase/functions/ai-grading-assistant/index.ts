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
    const { questions, studentAnswers, examTitle, totalMarks } = await req.json();

    if (!questions || !studentAnswers) {
      return new Response(
        JSON.stringify({ error: "Questions and student answers are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    // Build the grading context
    const gradingContext = questions.map((q: any, i: number) => {
      const studentAnswer = studentAnswers[q.id] || "No answer provided";
      return `Question ${i + 1} (${q.marks} marks): ${q.question_text}
Type: ${q.question_type}
Correct Answer: ${q.correct_answer}
Student Answer: ${studentAnswer}
Is Correct: ${studentAnswer === q.correct_answer ? "Yes" : "No"}`;
    }).join("\n\n");

    const systemPrompt = `You are an educational grading assistant. Analyze the exam submission and provide helpful feedback.

Based on the questions and answers provided:
1. Identify areas where the student performed well
2. Identify areas that need improvement
3. Provide constructive feedback for each incorrect answer
4. Suggest study topics based on mistakes
5. Give an overall assessment and encouragement

Return your response as a valid JSON object with this structure:
{
  "overallFeedback": "A brief overall assessment",
  "strengths": ["List of areas where the student did well"],
  "improvements": ["List of areas needing improvement"],
  "questionFeedback": [
    {
      "questionNumber": 1,
      "isCorrect": true/false,
      "feedback": "Specific feedback for this question"
    }
  ],
  "studyRecommendations": ["Topics to focus on for improvement"],
  "encouragement": "A motivational message for the student"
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
          { role: "user", content: `Exam: ${examTitle}\nTotal Marks: ${totalMarks}\n\n${gradingContext}` },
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
          JSON.stringify({ error: "AI credits exhausted. Please add funds to continue." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      throw new Error("Failed to generate grading feedback");
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error("No response from AI");
    }

    // Parse the JSON response
    let feedback;
    try {
      feedback = JSON.parse(content);
    } catch {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        feedback = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error("Failed to parse AI response");
      }
    }

    return new Response(
      JSON.stringify(feedback),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("AI Grading Assistant error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
