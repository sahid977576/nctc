import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const BREVO_API_KEY = Deno.env.get("BREVO_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ExamResultEmailRequest {
  studentName: string;
  studentEmail: string;
  studentId?: string;
  examTitle: string;
  courseName: string;
  score: number;
  totalMarks: number;
  percentage: number;
  passed: boolean;
  grade?: string;
  feedback?: string;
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
        tag: "exam-result",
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
      examTitle, 
      courseName, 
      score, 
      totalMarks, 
      percentage, 
      passed,
      grade,
      feedback 
    }: ExamResultEmailRequest = await req.json();

    const statusColor = passed ? '#22c55e' : '#ef4444';
    const statusText = passed ? 'PASSED' : 'NEEDS IMPROVEMENT';

    const emailResponse = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: { name: "NCTC", email: "noreply@nctc.in.net" },
        to: [{ email: studentEmail, name: studentName }],
        subject: `Exam Results: ${examTitle} - ${statusText}`,
        htmlContent: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #1e3a5f, #2d5a87); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
            .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
            .result-card { background: white; border-radius: 8px; padding: 20px; margin: 20px 0; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
            .status { font-size: 24px; font-weight: bold; color: ${statusColor}; text-align: center; padding: 10px; border-radius: 6px; background: ${statusColor}15; }
            .score-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px; margin-top: 20px; }
            .score-item { text-align: center; padding: 15px; background: #f0f0f0; border-radius: 6px; }
            .score-value { font-size: 24px; font-weight: bold; color: #1e3a5f; }
            .score-label { font-size: 12px; color: #666; }
            .footer { text-align: center; margin-top: 20px; color: #666; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>📝 Exam Results</h1>
              <p>${examTitle}</p>
            </div>
            <div class="content">
              <p>Dear <strong>${studentName}</strong>,</p>
              <p>Your exam results for <strong>${courseName}</strong> are now available.</p>
              
              <div class="result-card">
                <div class="status">${statusText}</div>
                <div class="score-grid">
                  <div class="score-item">
                    <div class="score-value">${score}/${totalMarks}</div>
                    <div class="score-label">Score</div>
                  </div>
                  <div class="score-item">
                    <div class="score-value">${percentage.toFixed(1)}%</div>
                    <div class="score-label">Percentage</div>
                  </div>
                  <div class="score-item">
                    <div class="score-value">${grade || 'N/A'}</div>
                    <div class="score-label">Grade</div>
                  </div>
                </div>
              </div>

              ${feedback ? `
              <div class="result-card">
                <h3>Instructor Feedback:</h3>
                <p>${feedback}</p>
              </div>
              ` : ''}

              <p>${passed 
                ? 'Congratulations on your excellent performance! Keep up the great work.' 
                : 'Don\'t be discouraged. Review the course materials and you can retake the exam when ready.'}
              </p>
              
              <p>Best regards,<br><strong>National Computer Training Centre</strong></p>
            </div>
            <div class="footer">
              <p>© ${new Date().getFullYear()} NCTC. All rights reserved.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      }),
    });

    const data = await emailResponse.json();
    console.log("Exam result email sent:", data);

    // Send push notification if studentId is provided
    if (studentId) {
      const emoji = passed ? "🎉" : "📝";
      const pushBody = passed 
        ? `Congratulations! You passed ${examTitle} with ${percentage.toFixed(0)}%!`
        : `Your result for ${examTitle}: ${percentage.toFixed(0)}%. Keep practicing!`;
      
      await sendPushNotification(
        supabaseUrl,
        supabaseServiceKey,
        studentId,
        `${emoji} Exam Result Available`,
        pushBody,
        "/student/results"
      );
    }

    if (!emailResponse.ok) {
      throw new Error(data.message || "Failed to send email");
    }

    return new Response(JSON.stringify({ success: true, data }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error sending exam result email:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
