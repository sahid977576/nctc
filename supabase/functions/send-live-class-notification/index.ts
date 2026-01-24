import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const BREVO_API_KEY = Deno.env.get("BREVO_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface LiveClassNotificationRequest {
  liveClassId: string;
  notificationType: "scheduled" | "reminder" | "starting_soon";
}

// Helper function to send push notifications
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
        tag: "live-class",
      }),
    });
    const result = await response.json();
    console.log(`Push notifications result:`, result);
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

    const { liveClassId, notificationType }: LiveClassNotificationRequest = await req.json();

    // Fetch live class details
    const { data: liveClass, error: classError } = await supabase
      .from("live_classes")
      .select("*")
      .eq("id", liveClassId)
      .single();

    if (classError || !liveClass) {
      throw new Error("Live class not found");
    }

    // Get course details if linked
    let courseName = "General Session";
    let courseId = liveClass.course_id;
    if (courseId) {
      const { data: course } = await supabase
        .from("courses")
        .select("title")
        .eq("id", courseId)
        .single();
      if (course) {
        courseName = course.title;
      }
    }

    // Get host details
    const { data: host } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", liveClass.host_id)
      .single();
    const hostName = host?.full_name || "Instructor";

    // Get students to notify
    let studentEmails: { email: string; name: string }[] = [];
    let studentIds: string[] = [];

    if (courseId) {
      const { data: enrollments } = await supabase
        .from("enrollments")
        .select("student_id")
        .eq("course_id", courseId)
        .eq("status", "active");

      if (enrollments && enrollments.length > 0) {
        studentIds = enrollments.map(e => e.student_id);
        const { data: students } = await supabase
          .from("profiles")
          .select("id, email, full_name")
          .in("id", studentIds);

        if (students) {
          studentEmails = students.filter(s => s.email).map(s => ({ email: s.email!, name: s.full_name || "Student" }));
        }
      }
    } else {
      const { data: allStudentRoles } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "student");

      if (allStudentRoles && allStudentRoles.length > 0) {
        const userIds = allStudentRoles.map(r => r.user_id);
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, email, full_name")
          .in("user_id", userIds);

        if (profiles) {
          studentIds = profiles.map(p => p.id);
          studentEmails = profiles.filter(p => p.email).map(p => ({ email: p.email!, name: p.full_name || "Student" }));
        }
      }
    }

    if (studentEmails.length === 0) {
      console.log("No students to notify");
      return new Response(
        JSON.stringify({ success: true, message: "No students to notify" }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Format scheduled time
    const scheduledDate = new Date(liveClass.scheduled_at);
    const formattedDate = scheduledDate.toLocaleDateString("en-IN", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    const formattedTime = scheduledDate.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });

    // Determine notification content
    let subject = "";
    let heading = "";
    let messageBody = "";
    let pushTitle = "";
    let pushBody = "";

    switch (notificationType) {
      case "scheduled":
        subject = `📅 New Live Class Scheduled: ${liveClass.title}`;
        heading = "New Live Class Scheduled!";
        messageBody = `A new live class has been scheduled for you.`;
        pushTitle = "📅 New Live Class Scheduled";
        pushBody = `"${liveClass.title}" for ${courseName} on ${formattedDate} at ${formattedTime}`;
        break;
      case "reminder":
        subject = `⏰ Reminder: Live Class Tomorrow - ${liveClass.title}`;
        heading = "Live Class Tomorrow!";
        messageBody = `Don't forget! Your live class is scheduled for tomorrow.`;
        pushTitle = "⏰ Live Class Tomorrow";
        pushBody = `"${liveClass.title}" is tomorrow at ${formattedTime}. Don't miss it!`;
        break;
      case "starting_soon":
        subject = `🔴 Starting Soon: ${liveClass.title}`;
        heading = "Live Class Starting Soon!";
        messageBody = `Your live class is about to start in 15 minutes.`;
        pushTitle = "🔴 Live Class Starting Now!";
        pushBody = `"${liveClass.title}" is starting in 15 minutes. Tap to join!`;
        break;
    }

    // Send push notifications to all students
    if (studentIds.length > 0) {
      await sendPushNotifications(
        supabaseUrl,
        supabaseServiceKey,
        studentIds,
        pushTitle,
        pushBody,
        `/student/live-classes?join=${liveClassId}`
      );
    }

    // Send emails in batches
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
          to: batch,
          subject,
          htmlContent: `
            <!DOCTYPE html>
            <html>
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
            </head>
            <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 0; background-color: #f4f4f9;">
              <div style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
                <div style="background: linear-gradient(135deg, #1e3a5f 0%, #2d5a87 100%); padding: 30px; border-radius: 16px 16px 0 0; text-align: center;">
                  <h1 style="color: white; margin: 0; font-size: 28px;">${heading}</h1>
                </div>
                
                <div style="background: white; padding: 40px; border-radius: 0 0 16px 16px; box-shadow: 0 4px 20px rgba(0,0,0,0.1);">
                  <p style="color: #333; font-size: 16px; line-height: 1.6; margin-bottom: 24px;">${messageBody}</p>
                  
                  <div style="background: #f8f9fa; border-radius: 12px; padding: 24px; margin-bottom: 24px;">
                    <h2 style="color: #1e3a5f; margin: 0 0 16px 0; font-size: 20px;">${liveClass.title}</h2>
                    
                    <table style="width: 100%;">
                      <tr>
                        <td style="padding: 8px 0; color: #666;">📚 Course:</td>
                        <td style="padding: 8px 0; color: #333; font-weight: 500;">${courseName}</td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0; color: #666;">👨‍🏫 Instructor:</td>
                        <td style="padding: 8px 0; color: #333; font-weight: 500;">${hostName}</td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0; color: #666;">📅 Date:</td>
                        <td style="padding: 8px 0; color: #333; font-weight: 500;">${formattedDate}</td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0; color: #666;">⏰ Time:</td>
                        <td style="padding: 8px 0; color: #333; font-weight: 500;">${formattedTime}</td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0; color: #666;">⏱️ Duration:</td>
                        <td style="padding: 8px 0; color: #333; font-weight: 500;">${liveClass.duration_minutes} minutes</td>
                      </tr>
                    </table>
                    
                    ${liveClass.description ? `<p style="margin-top: 16px; color: #666; font-size: 14px; border-top: 1px solid #e0e0e0; padding-top: 16px;">${liveClass.description}</p>` : ''}
                  </div>
                  
                  <div style="text-align: center; margin-bottom: 24px;">
                    <a href="https://nctc.in.net/student/live-classes?join=${liveClassId}" style="display: inline-block; background: linear-gradient(135deg, #1e3a5f 0%, #2d5a87 100%); color: white; padding: 14px 32px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px;">Join Live Class</a>
                  </div>
                  
                  <p style="color: #666; font-size: 14px; text-align: center;">
                    Make sure to join on time for the best learning experience!
                  </p>
                </div>
                
                <div style="text-align: center; padding: 24px; color: #888; font-size: 12px;">
                  <p>National Computer Training Centre (NCTC)</p>
                  <p>This is an automated notification. Please do not reply to this email.</p>
                </div>
              </div>
            </body>
            </html>
          `,
        }),
      });
    }

    console.log(`Live class notification sent to ${studentEmails.length} students`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: `Notification sent to ${studentEmails.length} students`,
        recipientCount: studentEmails.length 
      }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: any) {
    console.error("Error sending live class notification:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
