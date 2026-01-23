const BREVO_API_KEY = Deno.env.get("BREVO_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface TeacherWelcomeRequest {
  teacherName: string;
  teacherEmail: string;
  username: string;
  password: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    if (!BREVO_API_KEY) {
      throw new Error("BREVO_API_KEY not configured");
    }

    const { teacherName, teacherEmail, username, password }: TeacherWelcomeRequest = await req.json();

    if (!teacherName || !teacherEmail) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const emailResponse = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: { name: "NCTC Academy", email: "noreply@nctc.in.net" },
        to: [{ email: teacherEmail, name: teacherName }],
        subject: "Welcome to NCTC Academy - Your Teacher Account",
        htmlContent: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 0; background-color: #f4f7fa;">
          <div style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
            <div style="background: linear-gradient(135deg, #1e3a5f 0%, #2d5a87 100%); border-radius: 16px 16px 0 0; padding: 40px 30px; text-align: center;">
              <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 600;">Welcome to NCTC Academy!</h1>
              <p style="color: #c9a227; margin: 10px 0 0; font-size: 16px;">Your Teacher Account is Ready</p>
            </div>
            
            <div style="background-color: #ffffff; padding: 40px 30px; border-radius: 0 0 16px 16px; box-shadow: 0 4px 20px rgba(0,0,0,0.1);">
              <p style="color: #333; font-size: 16px; line-height: 1.6; margin: 0 0 20px;">
                Dear <strong>${teacherName}</strong>,
              </p>
              
              <p style="color: #555; font-size: 15px; line-height: 1.6; margin: 0 0 25px;">
                We're excited to welcome you as a teacher at NCTC Academy! Your account has been created and you can now access the teacher portal.
              </p>
              
              <div style="background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%); border-radius: 12px; padding: 25px; margin: 25px 0; border-left: 4px solid #c9a227;">
                <h3 style="color: #1e3a5f; margin: 0 0 15px; font-size: 16px;">Your Login Credentials:</h3>
                <table style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td style="padding: 8px 0; color: #666; font-size: 14px; width: 100px;">Email:</td>
                    <td style="padding: 8px 0; color: #333; font-size: 14px; font-weight: 600;">${teacherEmail}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #666; font-size: 14px;">Username:</td>
                    <td style="padding: 8px 0; color: #333; font-size: 14px; font-weight: 600;">${username}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #666; font-size: 14px;">Password:</td>
                    <td style="padding: 8px 0; color: #333; font-size: 14px; font-weight: 600; font-family: monospace; background: #fff3cd; padding: 5px 10px; border-radius: 4px;">${password}</td>
                  </tr>
                </table>
              </div>
              
              <div style="background-color: #fff3cd; border-radius: 8px; padding: 15px; margin: 20px 0;">
                <p style="color: #856404; font-size: 13px; margin: 0;">
                  🔐 <strong>Security Note:</strong> Please change your password after your first login for security purposes.
                </p>
              </div>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="https://nctc.lovable.app/login" 
                   style="display: inline-block; background: linear-gradient(135deg, #1e3a5f 0%, #2d5a87 100%); color: #ffffff; text-decoration: none; padding: 14px 35px; border-radius: 8px; font-size: 16px; font-weight: 600; box-shadow: 0 4px 15px rgba(30,58,95,0.3);">
                  Login to Portal
                </a>
              </div>
              
              <div style="border-top: 1px solid #eee; padding-top: 25px; margin-top: 25px;">
                <h4 style="color: #1e3a5f; margin: 0 0 15px; font-size: 15px;">As a teacher, you can:</h4>
                <ul style="color: #555; font-size: 14px; line-height: 1.8; margin: 0; padding-left: 20px;">
                  <li>Create and manage courses</li>
                  <li>Add modules and lessons with video content</li>
                  <li>Create exams and grade student submissions</li>
                  <li>Track student progress and performance</li>
                  <li>Issue completion certificates</li>
                </ul>
              </div>
              
              <p style="color: #555; font-size: 14px; line-height: 1.6; margin: 30px 0 0;">
                If you have any questions, please contact the administration.
              </p>
              
              <p style="color: #333; font-size: 14px; margin: 20px 0 0;">
                Best regards,<br>
                <strong style="color: #1e3a5f;">NCTC Academy Team</strong>
              </p>
            </div>
            
            <div style="text-align: center; padding: 20px;">
              <p style="color: #999; font-size: 12px; margin: 0;">
                © ${new Date().getFullYear()} National Computer Training Centre. All rights reserved.
              </p>
            </div>
          </div>
        </body>
        </html>
      `,
      }),
    });

    const data = await emailResponse.json();
    console.log("Teacher welcome email sent successfully:", data);

    if (!emailResponse.ok) {
      throw new Error(data.message || "Failed to send email");
    }

    return new Response(
      JSON.stringify({ success: true, emailResponse: data }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("Error sending teacher welcome email:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
