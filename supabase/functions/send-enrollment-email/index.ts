import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface EnrollmentEmailRequest {
  studentName: string;
  studentEmail: string;
  courseName: string;
  enrollmentDate: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { studentName, studentEmail, courseName, enrollmentDate }: EnrollmentEmailRequest = await req.json();

    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: "NCTC <onboarding@resend.dev>",
        to: [studentEmail],
        subject: `Enrollment Confirmed - ${courseName}`,
        html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #1e3a5f, #2d5a87); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
            .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
            .highlight { background: #c9a227; color: white; padding: 15px; border-radius: 6px; text-align: center; margin: 20px 0; }
            .footer { text-align: center; margin-top: 20px; color: #666; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>🎓 Enrollment Confirmed!</h1>
            </div>
            <div class="content">
              <p>Dear <strong>${studentName}</strong>,</p>
              <p>Congratulations! Your enrollment has been successfully confirmed.</p>
              <div class="highlight">
                <h2 style="margin: 0;">${courseName}</h2>
              </div>
              <p><strong>Enrollment Date:</strong> ${new Date(enrollmentDate).toLocaleDateString('en-IN', { dateStyle: 'long' })}</p>
              <p>You can now access your course materials through your student dashboard. Start learning today!</p>
              <p>If you have any questions, please don't hesitate to contact us.</p>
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
    console.log("Enrollment email sent:", data);

    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error sending enrollment email:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
