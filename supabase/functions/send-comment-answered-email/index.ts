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
    const { commentId, answeredById } = await req.json();

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const brevoApiKey = Deno.env.get("BREVO_API_KEY");

    if (!brevoApiKey) {
      console.log("BREVO_API_KEY not configured");
      return new Response(
        JSON.stringify({ message: "Email service not configured" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get the comment with lesson details
    const { data: comment, error: commentError } = await supabase
      .from("lesson_comments")
      .select("id, content, user_id, lesson_id")
      .eq("id", commentId)
      .single();

    if (commentError || !comment) {
      console.error("Comment not found:", commentError);
      return new Response(
        JSON.stringify({ message: "Comment not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get the comment author's profile
    const { data: studentProfile } = await supabase
      .from("profiles")
      .select("full_name, email, user_id")
      .eq("user_id", comment.user_id)
      .single();

    if (!studentProfile?.email) {
      console.log("Student email not found");
      return new Response(
        JSON.stringify({ message: "Student email not found" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get lesson details
    const { data: lesson } = await supabase
      .from("lessons")
      .select("title, module_id")
      .eq("id", comment.lesson_id)
      .single();

    // Get teacher who answered
    const { data: teacherProfile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", answeredById)
      .single();

    // Send email notification via Brevo
    const emailResponse = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": brevoApiKey,
      },
      body: JSON.stringify({
        sender: { name: "NCTC", email: "noreply@nctc.in.net" },
        to: [{ email: studentProfile.email, name: studentProfile.full_name }],
        subject: "Your question has been addressed!",
        htmlContent: `
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
          </head>
          <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 0; background-color: #f4f4f7;">
            <div style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
              <div style="background: linear-gradient(135deg, #1e3a5f 0%, #2d5a87 100%); padding: 30px; border-radius: 16px 16px 0 0; text-align: center;">
                <h1 style="color: #ffffff; margin: 0; font-size: 24px;">Question Answered! ✅</h1>
              </div>
              <div style="background: #ffffff; padding: 40px 30px; border-radius: 0 0 16px 16px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
                <p style="color: #333333; font-size: 16px; line-height: 1.6;">
                  Hello <strong>${studentProfile.full_name}</strong>,
                </p>
                <p style="color: #555555; font-size: 16px; line-height: 1.6;">
                  Your question on <strong>"${lesson?.title || "a lesson"}"</strong> has been marked as answered by ${teacherProfile?.full_name || "your teacher"}.
                </p>
                <div style="background: #f8f9fa; border-left: 4px solid #1e3a5f; padding: 15px 20px; margin: 20px 0; border-radius: 0 8px 8px 0;">
                  <p style="color: #666666; font-size: 14px; margin: 0; font-style: italic;">
                    "${comment.content.substring(0, 150)}${comment.content.length > 150 ? "..." : ""}"
                  </p>
                </div>
                <p style="color: #555555; font-size: 16px; line-height: 1.6;">
                  If you have any follow-up questions, feel free to post a new comment on the lesson.
                </p>
                <div style="text-align: center; margin-top: 30px;">
                  <a href="https://nctc.lovable.app/student/dashboard" 
                     style="display: inline-block; background: linear-gradient(135deg, #1e3a5f 0%, #2d5a87 100%); color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px;">
                    Go to Dashboard
                  </a>
                </div>
                <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
                <p style="color: #999999; font-size: 12px; text-align: center;">
                  National Computer Training Centre<br>
                  This is an automated notification.
                </p>
              </div>
            </div>
          </body>
          </html>
        `,
      }),
    });

    const data = await emailResponse.json();
    console.log("Email sent successfully:", data);

    if (!emailResponse.ok) {
      throw new Error(data.message || "Failed to send email");
    }

    return new Response(
      JSON.stringify({ message: "Email sent", emailResponse: data }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
