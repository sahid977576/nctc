import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { studentId, studentEmail, studentName, lessons, scheduledTime, dayOfWeek } = await req.json();

    const brevoApiKey = Deno.env.get("BREVO_API_KEY");
    if (!brevoApiKey) {
      throw new Error("BREVO_API_KEY not configured");
    }

    if (!studentEmail) {
      throw new Error("Student email is required");
    }

    const lessonsList = lessons?.map((l: any) => `
      <li style="padding: 8px 0; border-bottom: 1px solid #e2e8f0;">
        <strong>${l.courseTitle}</strong>: ${l.lessonTitle} 
        <span style="color: #64748b;">(${l.duration} min)</span>
      </li>
    `).join('') || '<li>No specific lessons scheduled</li>';

    const emailHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #1e3a5f 0%, #2d5a87 100%); color: white; padding: 30px; border-radius: 12px 12px 0 0; text-align: center; }
          .content { background: #f8fafc; padding: 30px; border-radius: 0 0 12px 12px; }
          .card { background: white; border-radius: 8px; padding: 20px; margin: 15px 0; box-shadow: 0 2px 4px rgba(0,0,0,0.05); }
          ul { list-style: none; padding: 0; margin: 0; }
          .cta { display: inline-block; background: #1e3a5f; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; margin-top: 20px; }
          .footer { text-align: center; padding: 20px; color: #64748b; font-size: 12px; }
          .time-badge { background: #dbeafe; color: #1e40af; padding: 4px 12px; border-radius: 20px; font-size: 14px; font-weight: 600; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1 style="margin:0;">📚 Study Session Reminder</h1>
          <p style="margin:10px 0 0;opacity:0.9;">Time to learn, ${studentName}!</p>
        </div>
        <div class="content">
          <p>Your scheduled study session for <strong>${dayOfWeek || 'today'}</strong> is coming up!</p>
          
          <div style="text-align:center;margin:20px 0;">
            <span class="time-badge">⏰ ${scheduledTime || 'Now'}</span>
          </div>

          <div class="card">
            <h3 style="margin-top:0;">📖 Today's Learning Plan</h3>
            <ul>
              ${lessonsList}
            </ul>
          </div>

          <div class="card" style="background:#fef3c7;">
            <h4 style="margin:0 0 10px;">💡 Study Tips</h4>
            <ul style="color:#92400e;font-size:14px;">
              <li>• Find a quiet, distraction-free environment</li>
              <li>• Take short breaks every 25-30 minutes</li>
              <li>• Complete the daily assignment after each lesson</li>
            </ul>
          </div>

          <div style="text-align:center;">
            <a href="https://nctc.lovable.app/student/courses" class="cta">Start Learning →</a>
          </div>

          <p style="margin-top:30px;color:#64748b;font-size:14px;">
            This reminder was sent based on your personalized learning path. 
            Keep up the momentum! 🚀
          </p>
        </div>
        <div class="footer">
          <p>National Computer Training Centre (NCTC)</p>
          <p>To adjust your study schedule, visit your Learning Path settings.</p>
        </div>
      </body>
      </html>
    `;

    const emailResponse = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": brevoApiKey,
      },
      body: JSON.stringify({
        sender: { name: "NCTC Study Reminder", email: "noreply@nctc.in.net" },
        to: [{ email: studentEmail, name: studentName }],
        subject: `📚 Study Reminder: ${dayOfWeek || 'Today'}'s Learning Session`,
        htmlContent: emailHtml,
      }),
    });

    const data = await emailResponse.json();

    if (!emailResponse.ok) {
      throw new Error(data.message || "Failed to send email");
    }

    return new Response(
      JSON.stringify({ success: true }),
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
