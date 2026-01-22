import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "https://esm.sh/resend@2.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const resendApiKey = Deno.env.get("RESEND_API_KEY");

    if (!resendApiKey) {
      throw new Error("RESEND_API_KEY not configured");
    }

    const supabase = createClient(supabaseUrl, supabaseKey);
    const resend = new Resend(resendApiKey);

    // Get all students
    const { data: studentRoles } = await supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "student");

    if (!studentRoles || studentRoles.length === 0) {
      return new Response(JSON.stringify({ message: "No students found" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userIds = studentRoles.map(r => r.user_id);

    // Get student profiles with emails
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, user_id, full_name, email")
      .in("user_id", userIds)
      .not("email", "is", null);

    if (!profiles || profiles.length === 0) {
      return new Response(JSON.stringify({ message: "No student profiles with emails" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Calculate date range (last 7 days)
    const today = new Date();
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);

    let sentCount = 0;

    for (const profile of profiles) {
      try {
        // Get assignments for this student
        const { data: assignments } = await supabase
          .from("daily_assignments")
          .select("ai_score, status, assignment_date")
          .eq("student_id", profile.id)
          .gte("created_at", weekAgo.toISOString());

        const completed = assignments?.filter(a => a.status === "completed") || [];
        const avgScore = completed.length > 0
          ? Math.round(completed.reduce((sum, a) => sum + (a.ai_score || 0), 0) / completed.length)
          : 0;

        // Get exams graded this week
        const { data: exams } = await supabase
          .from("exam_submissions")
          .select("percentage, passed, exams(title)")
          .eq("student_id", profile.id)
          .eq("status", "graded")
          .gte("graded_at", weekAgo.toISOString());

        // Get lessons completed this week
        const { data: lessons } = await supabase
          .from("student_progress")
          .select("completed, lessons(title)")
          .eq("student_id", profile.id)
          .eq("completed", true)
          .gte("completed_at", weekAgo.toISOString());

        const examsPassed = exams?.filter((e: any) => e.passed).length || 0;
        const totalExams = exams?.length || 0;
        const lessonsCompleted = lessons?.length || 0;

        // Build email content
        const emailHtml = `
          <!DOCTYPE html>
          <html>
          <head>
            <style>
              body { font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
              .header { background: linear-gradient(135deg, #1e3a5f 0%, #2d5a87 100%); color: white; padding: 30px; border-radius: 12px 12px 0 0; text-align: center; }
              .content { background: #f8fafc; padding: 30px; border-radius: 0 0 12px 12px; }
              .stat-card { background: white; border-radius: 8px; padding: 20px; margin: 15px 0; box-shadow: 0 2px 4px rgba(0,0,0,0.05); }
              .stat-value { font-size: 32px; font-weight: bold; color: #1e3a5f; }
              .stat-label { color: #64748b; font-size: 14px; }
              .progress-bar { background: #e2e8f0; border-radius: 10px; height: 10px; margin-top: 10px; }
              .progress-fill { background: linear-gradient(90deg, #1e3a5f, #2d5a87); border-radius: 10px; height: 100%; }
              .footer { text-align: center; padding: 20px; color: #64748b; font-size: 12px; }
              .cta { display: inline-block; background: #1e3a5f; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; margin-top: 20px; }
            </style>
          </head>
          <body>
            <div class="header">
              <h1 style="margin:0;">📊 Weekly Performance Report</h1>
              <p style="margin:10px 0 0;opacity:0.9;">Hello, ${profile.full_name}!</p>
            </div>
            <div class="content">
              <p>Here's your learning progress summary for the past week:</p>
              
              <div class="stat-card">
                <div class="stat-value">${avgScore}%</div>
                <div class="stat-label">Average Daily Assignment Score</div>
                <div class="progress-bar"><div class="progress-fill" style="width:${avgScore}%"></div></div>
              </div>

              <div style="display:grid;grid-template-columns:1fr 1fr;gap:15px;">
                <div class="stat-card" style="text-align:center;">
                  <div class="stat-value" style="font-size:24px;">${completed.length}</div>
                  <div class="stat-label">Assignments Completed</div>
                </div>
                <div class="stat-card" style="text-align:center;">
                  <div class="stat-value" style="font-size:24px;">${lessonsCompleted}</div>
                  <div class="stat-label">Lessons Completed</div>
                </div>
              </div>

              ${totalExams > 0 ? `
              <div class="stat-card">
                <h3 style="margin-top:0;">🎯 Exam Results</h3>
                <p>You attempted ${totalExams} exam(s) this week and passed ${examsPassed}.</p>
                ${exams?.map((e: any) => `
                  <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #e2e8f0;">
                    <span>${(e.exams as any)?.title || 'Exam'}</span>
                    <span style="font-weight:bold;color:${e.passed ? '#22c55e' : '#ef4444'}">
                      ${e.percentage?.toFixed(0)}% ${e.passed ? '✓' : '✗'}
                    </span>
                  </div>
                `).join('') || ''}
              </div>
              ` : ''}

              <div style="text-align:center;">
                <a href="https://nctc.lovable.app/student/analytics" class="cta">View Full Analytics →</a>
              </div>

              <p style="margin-top:30px;">Keep up the great work! 🌟</p>
            </div>
            <div class="footer">
              <p>National Computer Training Centre (NCTC)</p>
              <p>This is an automated weekly report.</p>
            </div>
          </body>
          </html>
        `;

        await resend.emails.send({
          from: "NCTC <onboarding@resend.dev>",
          to: [profile.email],
          subject: `📊 Your Weekly Performance Report - ${avgScore}% Average Score`,
          html: emailHtml,
        });

        sentCount++;
      } catch (emailError) {
        console.error(`Failed to send email to ${profile.email}:`, emailError);
      }
    }

    return new Response(
      JSON.stringify({ success: true, sentCount }),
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
