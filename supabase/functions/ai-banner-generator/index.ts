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
    const { prompt, type } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const systemPrompt = `You are a marketing copywriter for NCTC (National Computer Training Centre), an educational institution offering computer courses.
Generate compelling, professional promotional banner content based on the user's request.

Guidelines:
- Keep titles SHORT and punchy (max 8 words)
- Subtitles should be concise but informative (max 15 words)
- Link text should be action-oriented (2-4 words)
- Consider seasonal relevance and urgency
- Use power words that drive action
- Be professional but engaging

You must respond with a JSON object containing the banner content.`;

    const body: Record<string, unknown> = {
      model: "google/gemini-3-flash-preview",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: prompt || "Generate an engaging promotional banner for our computer training courses" }
      ],
    };

    // Use tool calling for structured output
    body.tools = [
      {
        type: "function",
        function: {
          name: "generate_banner",
          description: "Generate promotional banner content for the educational institution",
          parameters: {
            type: "object",
            properties: {
              title: {
                type: "string",
                description: "Short, punchy banner title (max 8 words)"
              },
              subtitle: {
                type: "string",
                description: "Brief supporting text (max 15 words)"
              },
              link_text: {
                type: "string",
                description: "Call-to-action button text (2-4 words)"
              },
              suggested_bg_color: {
                type: "string",
                enum: ["primary", "accent", "success", "destructive", "gradient-hero", "gradient-admin"],
                description: "Suggested background color based on content mood"
              },
              suggested_animation: {
                type: "string",
                enum: ["slide", "fade", "zoom", "bounce", "flip", "rotate"],
                description: "Suggested animation style based on content energy"
              }
            },
            required: ["title", "subtitle", "link_text", "suggested_bg_color", "suggested_animation"],
            additionalProperties: false
          }
        }
      }
    ];
    body.tool_choice = { type: "function", function: { name: "generate_banner" } };

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted. Please add credits to continue." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      throw new Error("Failed to generate banner content");
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    
    if (!toolCall || toolCall.function.name !== "generate_banner") {
      throw new Error("Invalid response from AI");
    }

    const bannerContent = JSON.parse(toolCall.function.arguments);

    return new Response(JSON.stringify(bannerContent), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Banner generation error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Failed to generate banner" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
