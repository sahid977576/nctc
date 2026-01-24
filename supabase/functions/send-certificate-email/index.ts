import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const BREVO_API_KEY = Deno.env.get("BREVO_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface CertificateEmailRequest {
  studentName: string;
  studentEmail: string;
  studentId: string;
  courseName: string;
  certificateNumber: string;
  grade?: string;
  finalScore?: number;
  issueDate: string;
}

// Helper function to send push notification
async function sendPushNotification(
  supabaseUrl: string,
  supabaseServiceKey: string,
  userId: string,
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
        userId,
        title,
        body,
        url,
        tag: "certificate-issued",
      }),
    });
    const result = await response.json();
    console.log(`Push notification result:`, result);
    return result;
  } catch (error) {
    console.error("Error sending push notification:", error);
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

    const { 
      studentName, 
      studentEmail,
      studentId,
      courseName, 
      certificateNumber, 
      grade, 
      finalScore,
      issueDate 
    }: CertificateEmailRequest = await req.json();

    if (!studentEmail) {
      return new Response(
        JSON.stringify({ error: "Student email is required" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const gradeInfo = grade ? `Grade: ${grade}` : '';
    const scoreInfo = finalScore ? `Final Score: ${finalScore.toFixed(1)}%` : '';

    // Send email
    const emailResponse = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: { name: "NCTC", email: "noreply@nctc.in.net" },
        to: [{ email: studentEmail, name: studentName }],
        subject: `🎓 Congratulations! Your Certificate for ${courseName} is Ready`,
        htmlContent: `
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
          </head>
          <body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f5f5f5;">
            <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
              <div style="background: linear-gradient(135deg, #f59e0b, #d97706); padding: 40px 30px; text-align: center; border-radius: 12px 12px 0 0;">
                <h1 style="color: white; margin: 0; font-size: 28px;">🎓 Congratulations!</h1>
                <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0; font-size: 16px;">Your Certificate Has Been Issued</p>
              </div>
              
              <div style="background: white; padding: 40px 30px; border-radius: 0 0 12px 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                <p style="font-size: 18px; color: #333; margin-bottom: 20px;">Dear <strong>${studentName}</strong>,</p>
                
                <p style="color: #555; line-height: 1.6;">
                  We are pleased to inform you that you have successfully completed the course 
                  <strong style="color: #d97706;">${courseName}</strong> at the National Computer Training Center (NCTC).
                </p>
                
                <div style="background: #fef3c7; border-left: 4px solid #d97706; padding: 20px; margin: 25px 0; border-radius: 0 8px 8px 0;">
                  <h3 style="margin: 0 0 15px 0; color: #92400e;">Certificate Details</h3>
                  <p style="margin: 5px 0; color: #78350f;"><strong>Certificate Number:</strong> ${certificateNumber}</p>
                  <p style="margin: 5px 0; color: #78350f;"><strong>Course:</strong> ${courseName}</p>
                  <p style="margin: 5px 0; color: #78350f;"><strong>Issue Date:</strong> ${issueDate}</p>
                  ${gradeInfo ? `<p style="margin: 5px 0; color: #78350f;"><strong>${gradeInfo}</strong></p>` : ''}
                  ${scoreInfo ? `<p style="margin: 5px 0; color: #78350f;"><strong>${scoreInfo}</strong></p>` : ''}
                </div>
                
                <p style="color: #555; line-height: 1.6;">
                  You can download your certificate by logging into your student dashboard. 
                  Your certificate can also be verified online using the certificate number above.
                </p>
                
                <hr style="border: none; border-top: 1px solid #e5e5e5; margin: 30px 0;">
                
                <p style="color: #888; font-size: 14px; text-align: center;">
                  This is an automated message from NCTC. Please do not reply to this email.
                </p>
              </div>
              
              <div style="text-align: center; padding: 20px; color: #888; font-size: 12px;">
                <p>© 2024 National Computer Training Center. All rights reserved.</p>
              </div>
            </div>
          </body>
          </html>
        `,
      }),
    });

    const emailData = await emailResponse.json();
    console.log("Certificate email sent successfully:", emailData);

    // Send push notification if studentId is provided
    if (studentId) {
      await sendPushNotification(
        supabaseUrl,
        supabaseServiceKey,
        studentId,
        "🎓 Certificate Issued!",
        `Congratulations! Your certificate for ${courseName} is ready. Tap to download.`,
        "/student/certificates"
      );
    }

    if (!emailResponse.ok) {
      throw new Error(emailData.message || "Failed to send email");
    }

    return new Response(JSON.stringify({ success: true, data: emailData }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error in send-certificate-email function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
