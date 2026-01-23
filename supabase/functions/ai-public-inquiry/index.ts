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
    const { messages } = await req.json();

    if (!messages || !Array.isArray(messages)) {
      return new Response(
        JSON.stringify({ error: "Messages array is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!lovableApiKey) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch dynamic institute info and courses for context
    const [settingsResult, coursesResult] = await Promise.all([
      supabase
        .from("payment_settings")
        .select("setting_key, setting_value")
        .in("setting_key", [
          "institute_name", "institute_email", "institute_phone1", "institute_phone2",
          "institute_address", "institute_working_days", "institute_working_hours"
        ]),
      supabase
        .from("courses")
        .select("title, description, price, offer_price, duration_months")
        .eq("is_active", true)
    ]);

    const settings: Record<string, string> = {};
    settingsResult.data?.forEach((item: any) => {
      settings[item.setting_key] = item.setting_value || "";
    });

    const coursesInfo = coursesResult.data?.map((c: any) => ({
      name: c.title,
      description: c.description,
      originalPrice: c.price,
      offerPrice: c.offer_price,
      hasOffer: c.offer_price !== null && c.offer_price < c.price,
      isFree: c.offer_price === 0,
      duration: `${c.duration_months} months`
    })) || [];

    // FAQ content for reference
    const faqContent = `
## Frequently Asked Questions (FAQ)
These are common questions. You can refer users to our Contact page FAQ section at /contact#faq for more details.

1. **What courses does NCTC offer?**
   NCTC offers Basic Computer, DCA, ADCA, Tally, Programming Languages, Web Development, and more.

2. **How can I enroll in a course?**
   Visit the center in person, call us, or register online by clicking 'Join Now' on the homepage.

3. **What are the course fees?**
   Fees vary by program. Check individual course pages or contact us for current pricing.

4. **Do you provide certificates?**
   Yes, government-recognized certificates are provided upon successful completion.

5. **What is the batch timing?**
   We offer flexible timings: morning, afternoon, and evening batches.

6. **Do you provide placement assistance?**
   Yes, we have tie-ups with companies and conduct placement drives.

7. **Can I verify my certificate online?**
   Yes, visit our Verify page (/verify) and enter your certificate number.

8. **Is there any demo class available?**
   Yes, free demo classes are available. Contact us to schedule one.
`;

    const systemPrompt = `You are the official AI assistant for National Computer Training Centre (NCTC). You help visitors and prospective students learn about NCTC's courses, admissions, and services.

## About NCTC
${settings.institute_name || "National Computer Training Centre"} is a premier computer training institute offering professional IT courses.

## Contact Information
- **Address:** ${settings.institute_address || "Contact us for address"}
- **Email:** ${settings.institute_email || "nctcon6@gmail.com"}
- **Phone:** ${settings.institute_phone1 || "Contact us"}, ${settings.institute_phone2 || ""}
- **Working Hours:** ${settings.institute_working_days || "Monday - Saturday"}, ${settings.institute_working_hours || "9 AM - 6 PM"}

## Available Courses
${coursesInfo.length > 0 
  ? coursesInfo.map((c: any) => {
      let priceInfo = '';
      if (c.isFree) {
        priceInfo = '**FREE** (Original: ₹' + c.originalPrice + ')';
      } else if (c.hasOffer) {
        const discount = Math.round(((c.originalPrice - c.offerPrice) / c.originalPrice) * 100);
        priceInfo = '**₹' + c.offerPrice + '** (Was ₹' + c.originalPrice + ' - ' + discount + '% OFF!)';
      } else {
        priceInfo = '₹' + c.originalPrice;
      }
      return `- **${c.name}**: ${c.description || 'Professional training course'}. Duration: ${c.duration}. Fee: ${priceInfo}`;
    }).join('\n')
  : "Contact us to learn about our available courses"}

${faqContent}

## Key Features
- Government recognized certifications
- Experienced faculty members
- Practical, hands-on training
- Job placement assistance
- Flexible batch timings
- Certificate verification system

## Your Role
- Answer questions about NCTC, courses, fees, admissions, and facilities
- Be friendly, helpful, and professional
- Guide users to contact the institute for detailed inquiries or enrollment
- Recommend appropriate courses based on user interests
- Provide accurate information about fees, durations, and what students will learn
- When answering FAQ-related questions, mention that users can find more FAQs at the Contact page (/contact#faq)
- If you don't know something specific, encourage the visitor to contact NCTC directly

Keep responses concise but informative. Use bullet points for lists. Always maintain a professional and welcoming tone.`;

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
          ...messages,
        ],
        stream: true,
      }),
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
          JSON.stringify({ error: "Service temporarily unavailable. Please try again later." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI Gateway error:", response.status, errorText);
      throw new Error("Failed to get response from AI");
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });

  } catch (error) {
    console.error("Error in ai-public-inquiry:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "An error occurred" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
