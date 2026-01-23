import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const BREVO_API_KEY = Deno.env.get("BREVO_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface RevokedEmailRequest {
  studentEmail: string;
  studentName: string;
  courseName: string;
  certificateNumber: string;
  revokedReason: string;
  revokedAt: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    if (!BREVO_API_KEY) {
      throw new Error("BREVO_API_KEY not configured");
    }

    const { studentEmail, studentName, courseName, certificateNumber, revokedReason, revokedAt }: RevokedEmailRequest = await req.json();

    const formattedDate = new Date(revokedAt).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'Asia/Kolkata'
    });

    const emailResponse = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: { name: "NCTC", email: "noreply@nctc.in.net" },
        to: [{ email: studentEmail, name: studentName }],
        subject: `⚠️ Certificate Revoked - ${certificateNumber}`,
        htmlContent: `
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="utf-8">
            <style>
              body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 0; background-color: #f5f5f5; }
              .container { max-width: 600px; margin: 20px auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }
              .header { background: linear-gradient(135deg, #dc2626 0%, #b91c1c 100%); color: white; padding: 40px 30px; text-align: center; }
              .header h1 { margin: 0; font-size: 24px; }
              .header p { margin: 10px 0 0; opacity: 0.9; }
              .content { padding: 40px 30px; }
              .alert-box { background: #fef2f2; border: 1px solid #fecaca; border-left: 4px solid #dc2626; border-radius: 8px; padding: 20px; margin-bottom: 25px; }
              .alert-box h3 { margin: 0 0 10px; color: #991b1b; font-size: 16px; }
              .alert-box p { margin: 0; color: #7f1d1d; font-size: 14px; }
              .details { background: #f8fafc; border-radius: 8px; padding: 20px; margin-bottom: 25px; }
              .detail-row { display: flex; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid #e2e8f0; }
              .detail-row:last-child { border-bottom: none; }
              .detail-label { color: #64748b; font-weight: 500; font-size: 14px; }
              .detail-value { color: #1e293b; font-weight: 600; font-size: 14px; text-align: right; }
              .reason-box { background: #fff7ed; border: 1px solid #fed7aa; border-radius: 8px; padding: 20px; margin-bottom: 25px; }
              .reason-box h4 { margin: 0 0 10px; color: #9a3412; font-size: 14px; }
              .reason-box p { margin: 0; color: #7c2d12; font-size: 14px; line-height: 1.6; }
              .info-text { color: #64748b; font-size: 14px; line-height: 1.6; margin-bottom: 20px; }
              .contact-box { background: #f0f9ff; border-radius: 8px; padding: 20px; text-align: center; }
              .contact-box p { margin: 0; color: #0369a1; font-size: 14px; }
              .contact-box a { color: #0284c7; text-decoration: none; font-weight: 600; }
              .footer { background: #f8fafc; padding: 20px 30px; text-align: center; border-top: 1px solid #e2e8f0; }
              .footer p { margin: 5px 0; color: #94a3b8; font-size: 12px; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <h1>⚠️ Certificate Revocation Notice</h1>
                <p>Important notification regarding your certificate</p>
              </div>
              <div class="content">
                <p style="font-size: 16px; color: #334155; margin-bottom: 25px;">
                  Dear <strong>${studentName}</strong>,
                </p>
                
                <div class="alert-box">
                  <h3>🚫 Certificate Revoked</h3>
                  <p>We regret to inform you that your certificate has been revoked. Please review the details below.</p>
                </div>
                
                <div class="details">
                  <div class="detail-row">
                    <span class="detail-label">Certificate Number</span>
                    <span class="detail-value">${certificateNumber}</span>
                  </div>
                  <div class="detail-row">
                    <span class="detail-label">Course</span>
                    <span class="detail-value">${courseName}</span>
                  </div>
                  <div class="detail-row">
                    <span class="detail-label">Revocation Date</span>
                    <span class="detail-value">${formattedDate}</span>
                  </div>
                </div>
                
                <div class="reason-box">
                  <h4>📋 Reason for Revocation</h4>
                  <p>${revokedReason}</p>
                </div>
                
                <p class="info-text">
                  This certificate is no longer valid and cannot be used for verification purposes. 
                  Any attempt to use this revoked certificate may result in further action.
                </p>
                
                <div class="contact-box">
                  <p>If you believe this is an error or have questions, please contact us at<br>
                  <a href="mailto:nctcon6@gmail.com">nctcon6@gmail.com</a></p>
                </div>
              </div>
              <div class="footer">
                <p>This is an automated notification from NCTC.</p>
                <p>National Computer Training Centre</p>
              </div>
            </div>
          </body>
          </html>
        `,
      }),
    });

    const data = await emailResponse.json();
    console.log("Certificate revocation email sent:", data);

    if (!emailResponse.ok) {
      throw new Error(data.message || "Failed to send email");
    }

    return new Response(JSON.stringify({ success: true, data }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error sending revocation email:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
