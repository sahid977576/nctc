import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const BREVO_API_KEY = Deno.env.get("BREVO_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface VerificationNotificationRequest {
  type: "certificate" | "marksheet" | "student";
  documentNumber: string;
  studentName: string;
  courseName?: string;
  verifiedAt: string;
  ipAddress?: string;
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

    const { type, documentNumber, studentName, courseName, verifiedAt, ipAddress }: VerificationNotificationRequest = await req.json();

    // Get admin emails from profiles with admin role
    const { data: adminRoles } = await supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "admin");

    if (!adminRoles || adminRoles.length === 0) {
      console.log("No admins found to notify");
      return new Response(JSON.stringify({ success: true, message: "No admins to notify" }), {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const adminUserIds = adminRoles.map(r => r.user_id);
    const { data: adminProfiles } = await supabase
      .from("profiles")
      .select("email, full_name")
      .in("user_id", adminUserIds)
      .not("email", "is", null);

    if (!adminProfiles || adminProfiles.length === 0) {
      console.log("No admin emails found");
      return new Response(JSON.stringify({ success: true, message: "No admin emails found" }), {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const adminEmails = adminProfiles.filter(p => p.email).map(p => ({ email: p.email!, name: p.full_name || "Admin" }));

    const typeLabels = {
      certificate: "Certificate",
      marksheet: "Marksheet",
      student: "Student ID"
    };

    const documentLabel = typeLabels[type] || "Document";
    const formattedDate = new Date(verifiedAt).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "full",
      timeStyle: "medium"
    });

    const emailHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 0; background-color: #f4f4f4; }
          .container { max-width: 600px; margin: 20px auto; background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
          .header { background: linear-gradient(135deg, #1e3a5f 0%, #2d5a87 100%); color: white; padding: 30px; text-align: center; }
          .header h1 { margin: 0; font-size: 24px; }
          .content { padding: 30px; }
          .alert-box { background: #fff3cd; border: 1px solid #ffc107; border-radius: 6px; padding: 15px; margin-bottom: 20px; }
          .alert-box h3 { margin: 0 0 10px 0; color: #856404; }
          .details { background: #f8f9fa; border-radius: 6px; padding: 20px; }
          .detail-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #e9ecef; }
          .detail-row:last-child { border-bottom: none; }
          .detail-label { color: #6c757d; font-weight: 500; }
          .detail-value { color: #212529; font-weight: 600; }
          .footer { background: #f8f9fa; padding: 20px; text-align: center; color: #6c757d; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🔍 Verification Alert</h1>
          </div>
          <div class="content">
            <div class="alert-box">
              <h3>📋 ${documentLabel} Verification Performed</h3>
              <p style="margin: 0; color: #856404;">A document verification was performed on your system.</p>
            </div>
            <div class="details">
              <div class="detail-row">
                <span class="detail-label">Document Type</span>
                <span class="detail-value">${documentLabel}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">${type === "student" ? "Roll Number" : `${documentLabel} Number`}</span>
                <span class="detail-value">${documentNumber}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Student Name</span>
                <span class="detail-value">${studentName}</span>
              </div>
              ${courseName ? `
              <div class="detail-row">
                <span class="detail-label">Course</span>
                <span class="detail-value">${courseName}</span>
              </div>
              ` : ""}
              <div class="detail-row">
                <span class="detail-label">Verified At</span>
                <span class="detail-value">${formattedDate}</span>
              </div>
              ${ipAddress ? `
              <div class="detail-row">
                <span class="detail-label">IP Address</span>
                <span class="detail-value">${ipAddress}</span>
              </div>
              ` : ""}
            </div>
          </div>
          <div class="footer">
            <p>This is an automated audit notification from NCTC.</p>
            <p>National Computer Training Centre</p>
          </div>
        </div>
      </body>
      </html>
    `;

    // Send to all admin emails via Brevo
    const emailResponse = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: { name: "NCTC Verification", email: "noreply@nctc.in.net" },
        to: adminEmails,
        subject: `🔍 ${documentLabel} Verification Alert - ${documentNumber}`,
        htmlContent: emailHtml,
      }),
    });

    const data = await emailResponse.json();
    console.log("Verification notification sent:", data);

    if (!emailResponse.ok) {
      throw new Error(data.message || "Failed to send email");
    }

    return new Response(JSON.stringify({ success: true, emailResponse: data }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error sending verification notification:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
