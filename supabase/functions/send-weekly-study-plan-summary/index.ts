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
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const brevoApiKey = Deno.env.get("BREVO_API_KEY");
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");

    if (!brevoApiKey) {
      throw new Error("BREVO_API_KEY is not configured");
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get all students who have opted in for study reminders
    const { data: optedInStudents, error: studentsError } = await supabase
      .from("profiles")
      .select(`
        id,
        user_id,
        full_name,
        email
      `)
      .eq("study_reminders_enabled", true)
      .not("email", "is", null);

    if (studentsError) {
      throw studentsError;
    }

    if (!optedInStudents || optedInStudents.length === 0) {
      return new Response(
        JSON.stringify({ success: true, message: "No students opted in for study reminders" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Sending weekly study plan summaries to ${optedInStudents.length} students`);

    const emailResults = [];

    for (const student of optedInStudents) {
      try {
        // Get student's milestones
        const { data: milestones } = await supabase
          .from("study_plan_milestones")
          .select("*")
          .eq("student_id", student.id)
          .order("created_at", { ascending: true });

        // Get student's recent progress
        const { data: recentProgress } = await supabase
          .from("student_progress")
          .select(`
            completed,
            lesson:lessons (title)
          `)
          .eq("student_id", student.id)
          .eq("completed", true)
          .order("completed_at", { ascending: false })
          .limit(5);

        // Get student's enrollments
        const { data: enrollments } = await supabase
          .from("enrollments")
          .select(`
            course:courses (title)
          `)
          .eq("student_id", student.id)
          .eq("status", "active");

        // Calculate milestone stats
        const completedMilestones = milestones?.filter(m => m.status === "completed").length || 0;
        const inProgressMilestones = milestones?.filter(m => m.status === "in_progress").length || 0;
        const pendingMilestones = milestones?.filter(m => m.status === "pending").length || 0;
        const totalMilestones = milestones?.length || 0;
        const progressPercentage = totalMilestones > 0 
          ? Math.round((completedMilestones / totalMilestones) * 100) 
          : 0;

        // Generate AI summary
        let aiSummary = "";
        if (lovableApiKey) {
          try {
            const aiResponse = await fetch("https://lovable.dev/api/llm-proxy/openrouter/v1/chat/completions", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${lovableApiKey}`,
              },
              body: JSON.stringify({
                model: "google/gemini-2.5-flash-lite",
                messages: [
                  {
                    role: "system",
                    content: "You are an encouraging study coach. Generate a brief, personalized weekly summary (2-3 sentences) based on the student's progress. Be motivating and specific."
                  },
                  {
                    role: "user",
                    content: `Student: ${student.full_name}
Milestones: ${completedMilestones} completed, ${inProgressMilestones} in progress, ${pendingMilestones} pending
Recent lessons completed: ${recentProgress?.map(p => (p.lesson as any)?.title).filter(Boolean).join(", ") || "None this week"}
Courses: ${enrollments?.map(e => (e.course as any)?.title).join(", ") || "No active courses"}`
                  }
                ],
                temperature: 0.7,
                max_tokens: 200,
              }),
            });

            if (aiResponse.ok) {
              const aiData = await aiResponse.json();
              aiSummary = aiData.choices?.[0]?.message?.content || "";
            }
          } catch (aiError) {
            console.error("AI summary generation failed:", aiError);
          }
        }

        // Default summary if AI fails
        if (!aiSummary) {
          aiSummary = `You've completed ${completedMilestones} milestone${completedMilestones !== 1 ? "s" : ""} so far. ${
            inProgressMilestones > 0 
              ? `Keep working on your ${inProgressMilestones} in-progress goal${inProgressMilestones !== 1 ? "s" : ""}!`
              : pendingMilestones > 0 
                ? "Ready to start your next milestone?"
                : "Great job staying on track!"
          }`;
        }

        // Build email content
        const milestonesHtml = milestones?.slice(0, 5).map(m => `
          <tr>
            <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">
              ${m.status === "completed" ? "✅" : m.status === "in_progress" ? "🔄" : "⏳"}
              ${m.title}
            </td>
            <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center;">
              <span style="padding: 4px 8px; border-radius: 4px; font-size: 12px; ${
                m.status === "completed" 
                  ? "background-color: #d1fae5; color: #065f46;"
                  : m.status === "in_progress"
                    ? "background-color: #fef3c7; color: #92400e;"
                    : "background-color: #f3f4f6; color: #6b7280;"
              }">
                ${m.status === "completed" ? "Completed" : m.status === "in_progress" ? "In Progress" : "Pending"}
              </span>
            </td>
          </tr>
        `).join("") || "<tr><td colspan='2' style='padding: 12px; text-align: center; color: #6b7280;'>No milestones yet. Create your study plan!</td></tr>";

        const emailHtml = `
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
          </head>
          <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #1f2937; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="background: linear-gradient(135deg, #1e3a5f 0%, #2d5a87 100%); color: white; padding: 30px; border-radius: 12px 12px 0 0; text-align: center;">
              <h1 style="margin: 0; font-size: 24px;">📚 Weekly Study Plan Summary</h1>
              <p style="margin: 10px 0 0 0; opacity: 0.9;">Hello, ${student.full_name}!</p>
            </div>
            
            <div style="background: #f9fafb; padding: 30px; border: 1px solid #e5e7eb; border-top: none;">
              <!-- Progress Overview -->
              <div style="background: white; padding: 20px; border-radius: 8px; margin-bottom: 20px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
                <h2 style="margin: 0 0 15px 0; font-size: 18px; color: #1e3a5f;">📊 Your Progress This Week</h2>
                <div style="background: #e5e7eb; border-radius: 10px; height: 20px; overflow: hidden;">
                  <div style="background: linear-gradient(90deg, #1e3a5f, #c9a227); height: 100%; width: ${progressPercentage}%; border-radius: 10px;"></div>
                </div>
                <p style="text-align: center; margin: 10px 0 0 0; font-size: 14px; color: #6b7280;">
                  ${progressPercentage}% Complete • ${completedMilestones} of ${totalMilestones} milestones achieved
                </p>
              </div>
              
              <!-- AI Summary -->
              <div style="background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%); padding: 20px; border-radius: 8px; margin-bottom: 20px;">
                <p style="margin: 0; font-size: 15px; color: #92400e;">
                  <strong>✨ Your Weekly Insight:</strong><br>
                  ${aiSummary}
                </p>
              </div>
              
              <!-- Milestones Table -->
              <div style="background: white; padding: 20px; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
                <h2 style="margin: 0 0 15px 0; font-size: 18px; color: #1e3a5f;">🎯 Your Milestones</h2>
                <table style="width: 100%; border-collapse: collapse;">
                  <thead>
                    <tr style="background: #f3f4f6;">
                      <th style="padding: 12px; text-align: left; font-weight: 600;">Milestone</th>
                      <th style="padding: 12px; text-align: center; font-weight: 600;">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${milestonesHtml}
                  </tbody>
                </table>
              </div>
              
              <!-- CTA -->
              <div style="text-align: center; margin-top: 25px;">
                <a href="https://nctc.lovable.app/student/study-plan" 
                   style="display: inline-block; background: linear-gradient(135deg, #1e3a5f 0%, #2d5a87 100%); color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: 600;">
                  View Full Study Plan →
                </a>
              </div>
            </div>
            
            <div style="background: #1e3a5f; color: white; padding: 20px; border-radius: 0 0 12px 12px; text-align: center; font-size: 12px;">
              <p style="margin: 0;">National Computer Training Centre</p>
              <p style="margin: 5px 0 0 0; opacity: 0.7;">You received this email because you opted in for weekly study reminders.</p>
              <p style="margin: 5px 0 0 0; opacity: 0.7;">Manage your preferences in your profile settings.</p>
            </div>
          </body>
          </html>
        `;

        // Send email via Brevo
        const emailResponse = await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "api-key": brevoApiKey,
          },
          body: JSON.stringify({
            sender: { name: "NCTC Study Planner", email: "noreply@nctc.in.net" },
            to: [{ email: student.email, name: student.full_name }],
            subject: `📚 Your Weekly Study Plan Summary - ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
            htmlContent: emailHtml,
          }),
        });

        if (!emailResponse.ok) {
          const errorText = await emailResponse.text();
          console.error(`Failed to send email to ${student.email}:`, errorText);
          emailResults.push({ studentId: student.id, success: false, error: errorText });
        } else {
          console.log(`Email sent successfully to ${student.email}`);
          emailResults.push({ studentId: student.id, success: true });
        }

      } catch (studentError) {
        console.error(`Error processing student ${student.id}:`, studentError);
        emailResults.push({ studentId: student.id, success: false, error: String(studentError) });
      }
    }

    const successCount = emailResults.filter(r => r.success).length;
    const failureCount = emailResults.filter(r => !r.success).length;

    return new Response(
      JSON.stringify({
        success: true,
        message: `Weekly summaries sent: ${successCount} successful, ${failureCount} failed`,
        results: emailResults,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error sending weekly study plan summaries:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Failed to send weekly summaries" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
