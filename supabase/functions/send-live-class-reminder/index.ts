import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const BREVO_API_KEY = Deno.env.get("BREVO_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// Helper function to send push notifications to users
async function sendPushNotifications(
  supabaseUrl: string,
  supabaseServiceKey: string,
  userIds: string[],
  title: string,
  body: string,
  url: string
) {
  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/send-push-notification`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${supabaseServiceKey}`,
      },
      body: JSON.stringify({
        userIds,
        title,
        body,
        url,
        tag: "live-class-reminder",
      }),
    });
    
    const result = await response.json();
    console.log(`Push notifications result: ${JSON.stringify(result)}`);
    return result;
  } catch (error) {
    console.error("Error sending push notifications:", error);
    return null;
  }
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    if (!BREVO_API_KEY) {
      throw new Error("BREVO_API_KEY not configured");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    console.log("Checking for upcoming live classes...");

    // Get classes starting in the next 15-20 minutes
    const now = new Date();
    const in15Min = new Date(now.getTime() + 15 * 60 * 1000);
    const in20Min = new Date(now.getTime() + 20 * 60 * 1000);

    const { data: upcomingClasses, error: classError } = await supabase
      .from("live_classes")
      .select("id, title, scheduled_at, meeting_url, course_id, duration_minutes, host_id")
      .eq("status", "scheduled")
      .gte("scheduled_at", in15Min.toISOString())
      .lte("scheduled_at", in20Min.toISOString());

    if (classError) throw classError;

    if (!upcomingClasses || upcomingClasses.length === 0) {
      console.log("No upcoming classes in the next 15-20 minutes");
      return new Response(
        JSON.stringify({ message: "No upcoming classes", count: 0 }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    console.log(`Found ${upcomingClasses.length} classes starting soon`);

    let emailsSent = 0;
    let pushNotificationsSent = 0;

    for (const liveClass of upcomingClasses) {
      // Get host name
      const { data: host } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", liveClass.host_id)
        .single();

      // Get course info if exists
      let courseName = "General Session";
      let studentIds: string[] = [];
      let studentEmails: { email: string; name: string }[] = [];

      if (liveClass.course_id) {
        const { data: course } = await supabase
          .from("courses")
          .select("title")
          .eq("id", liveClass.course_id)
          .single();
        
        if (course) courseName = course.title;

        // Get enrolled students' emails and IDs
        const { data: enrollments } = await supabase
          .from("enrollments")
          .select("student_id")
          .eq("course_id", liveClass.course_id)
          .in("status", ["active", "completed"]);

        if (enrollments && enrollments.length > 0) {
          studentIds = enrollments.map(e => e.student_id);
          const { data: students } = await supabase
            .from("profiles")
            .select("id, email, full_name")
            .in("id", studentIds);

          studentEmails = (students || [])
            .filter(s => s.email)
            .map(s => ({ email: s.email, name: s.full_name || "Student" }));
        }
      } else {
        // Get all student emails for public classes
        const { data: studentRoles } = await supabase
          .from("user_roles")
          .select("user_id")
          .eq("role", "student");

        if (studentRoles && studentRoles.length > 0) {
          const userIds = studentRoles.map(r => r.user_id);
          const { data: students } = await supabase
            .from("profiles")
            .select("id, email, full_name")
            .in("user_id", userIds);

          studentIds = (students || []).map(s => s.id);
          studentEmails = (students || [])
            .filter(s => s.email)
            .map(s => ({ email: s.email, name: s.full_name || "Student" }));
        }
      }

      if (studentEmails.length === 0) {
        console.log(`No students to notify for class: ${liveClass.title}`);
        continue;
      }

      console.log(`Sending reminder to ${studentEmails.length} students for: ${liveClass.title}`);

      const scheduledTime = new Date(liveClass.scheduled_at);
      const formattedTime = scheduledTime.toLocaleString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      });

      // Generate direct join link
      const appUrl = "https://nctc.in.net";
      const directJoinLink = `${appUrl}/student/live-classes?join=${liveClass.id}`;

      // Send push notifications to all students
      if (studentIds.length > 0) {
        const pushResult = await sendPushNotifications(
          supabaseUrl,
          supabaseServiceKey,
          studentIds,
          `⏰ Live Class Starting in 15 min!`,
          `"${liveClass.title}" for ${courseName} is starting soon. Tap to join!`,
          `/student/live-classes?join=${liveClass.id}`
        );
        
        if (pushResult?.sent) {
          pushNotificationsSent += pushResult.sent;
        }
      }

      // Send reminder emails (batch to avoid rate limits)
      const batchSize = 50;
      for (let i = 0; i < studentEmails.length; i += batchSize) {
        const batch = studentEmails.slice(i, i + batchSize);
        
        await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "api-key": BREVO_API_KEY,
          },
          body: JSON.stringify({
            sender: { name: "NCTC", email: "noreply@nctc.in.net" },
            to: batch.map(s => ({ email: s.email, name: s.name })),
            subject: `⏰ Starting in 15 min: ${liveClass.title}`,
            htmlContent: `
              <!DOCTYPE html>
              <html>
              <head><meta charset="utf-8"></head>
              <body style="font-family: 'Segoe UI', sans-serif; background-color: #f5f5f5; margin: 0; padding: 20px;">
                <div style="max-width: 600px; margin: 0 auto;">
                  <div style="background: linear-gradient(135deg, #ef4444, #dc2626); padding: 30px; text-align: center; border-radius: 12px 12px 0 0;">
                    <h1 style="color: white; margin: 0; font-size: 24px;">⏰ Starting Soon!</h1>
                    <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0;">Your live class begins in 15 minutes</p>
                  </div>
                  <div style="background: white; padding: 30px; border-radius: 0 0 12px 12px;">
                    <h2 style="color: #333; margin: 0 0 20px;">${liveClass.title}</h2>
                    
                    <div style="background: #fef2f2; border-left: 4px solid #ef4444; padding: 15px; margin-bottom: 20px;">
                      <p style="margin: 5px 0; color: #991b1b;"><strong>📅 Time:</strong> ${formattedTime}</p>
                      <p style="margin: 5px 0; color: #991b1b;"><strong>📚 Course:</strong> ${courseName}</p>
                      <p style="margin: 5px 0; color: #991b1b;"><strong>👨‍🏫 Host:</strong> ${host?.full_name || "Instructor"}</p>
                      <p style="margin: 5px 0; color: #991b1b;"><strong>⏱ Duration:</strong> ${liveClass.duration_minutes} minutes</p>
                    </div>
                    
                    <div style="text-align: center; margin: 25px 0;">
                      <a href="${directJoinLink}" style="display: inline-block; background: linear-gradient(135deg, #ef4444, #dc2626); color: white; padding: 15px 40px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px;">
                        🎥 Join Live Class Now
                      </a>
                    </div>
                    
                    <p style="color: #666; text-align: center; font-size: 14px;">
                      Click the button above or go to your student dashboard to join.
                    </p>
                    
                    <div style="margin-top: 20px; padding-top: 20px; border-top: 1px solid #eee; text-align: center;">
                      <p style="color: #999; font-size: 12px; margin: 0;">
                        Can't click the button? Copy this link:<br/>
                        <a href="${directJoinLink}" style="color: #ef4444; word-break: break-all;">${directJoinLink}</a>
                      </p>
                    </div>
                  </div>
                </div>
              </body>
              </html>
            `,
          }),
        });

        emailsSent += batch.length;
      }
    }

    console.log(`Sent ${emailsSent} reminder emails and ${pushNotificationsSent} push notifications`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: `Sent ${emailsSent} emails and ${pushNotificationsSent} push notifications for ${upcomingClasses.length} classes` 
      }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: any) {
    console.error("Error in send-live-class-reminder:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
