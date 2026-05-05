const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { prompt, format, tone, length } = await req.json();

    if (!prompt || typeof prompt !== "string" || prompt.trim().length < 3) {
      return new Response(
        JSON.stringify({ error: "Please provide a prompt (at least 3 characters)." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!lovableApiKey) {
      return new Response(
        JSON.stringify({ error: "AI service not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const wantHtml = format === "html";

    const toneMap: Record<string, string> = {
      professional: "Use a professional, polished tone.",
      formal: "Use a formal, respectful, and structured tone.",
      friendly: "Use a warm, friendly, and approachable tone.",
      casual: "Use a casual, conversational tone.",
      urgent: "Use an urgent, action-oriented tone that conveys importance.",
      motivational: "Use an inspiring, motivational, and encouraging tone.",
    };
    const lengthMap: Record<string, string> = {
      short: "Keep it very brief — 2-3 sentences maximum.",
      medium: "Write about one paragraph (4-6 sentences).",
      long: "Write a detailed, comprehensive email with multiple paragraphs.",
    };

    const toneInstruction = toneMap[tone || "professional"] || toneMap.professional;
    const lengthInstruction = lengthMap[length || "medium"] || lengthMap.medium;

    const systemPrompt = wantHtml
      ? `You are an expert email copywriter for NCTC (National Computer Training Centre), a computer training institution in Malda, West Bengal, India.

When the user describes what they want, generate a beautifully designed HTML email body.

Tone: ${toneInstruction}
Length: ${lengthInstruction}

Rules:
- Output ONLY the inner HTML content (no <html>, <head>, <body>, <!DOCTYPE> tags — just the content that goes inside the email body area).
- Use inline CSS styles for all formatting.
- Use professional, modern design: cards, colored sections, bold headings, clear typography.
- Use colors: primary blue #1e3a5f, accent gold #c9a227, text #374151, light backgrounds #f8fafc.
- Use emojis sparingly for visual appeal.
- Include proper spacing, padding, and line-height for readability.
- Make it mobile-friendly with simple layouts.
- Do NOT wrap output in code fences or markdown — return raw HTML only.`
      : `You are an expert email copywriter for NCTC (National Computer Training Centre), a computer training institution in Malda, West Bengal, India.

When the user describes what they want, generate a clear email body.

Tone: ${toneInstruction}
Length: ${lengthInstruction}

Rules:
- Output ONLY the email body text — no subject line, no greeting templates.
- Well-structured with line breaks for readability.
- Do NOT use markdown formatting or code fences — return plain text only.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${lovableApiKey}`,
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: prompt },
        ],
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
          JSON.stringify({ error: "AI credits exhausted. Please add funds." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errText = await response.text();
      console.error("AI API error:", errText);
      return new Response(
        JSON.stringify({ error: "AI service error" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "";

    return new Response(
      JSON.stringify({ content }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
