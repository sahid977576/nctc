import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const BREVO_API_KEY = Deno.env.get("BREVO_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function buildEmailHTML(content: string, subject: string): string {
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f0f4f8;font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f0f4f8;padding:30px 0;">
<tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(30,58,95,0.12);">
  <!-- Colored left & right borders via nested table -->
  <tr>
    <td style="padding:0;">
      <table width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td width="5" style="background:linear-gradient(180deg,#1e3a5f,#2d5a87);"></td>
          <td style="padding:0;">
            <!-- Header -->
            <div style="background:linear-gradient(135deg,#1e3a5f 0%,#2d5a87 50%,#3b7dd8 100%);padding:28px 24px;text-align:center;">
              <h1 style="color:#ffffff;margin:0;font-size:26px;letter-spacing:2px;font-weight:800;">NCTC</h1>
              <p style="color:#c9a227;margin:6px 0 0;font-size:13px;font-weight:600;letter-spacing:1px;">National Computer Training Centre</p>
            </div>
            <!-- Subject Header Box -->
            <div style="background:linear-gradient(135deg,#2563eb,#1d4ed8);margin:0;padding:16px 24px;text-align:center;">
              <h2 style="color:#ffffff;margin:0;font-size:18px;font-weight:700;letter-spacing:0.5px;">${subject}</h2>
            </div>
            <!-- Body Content -->
            <div style="padding:28px 28px 32px;">
              <div style="color:#374151;font-size:15px;line-height:1.8;">${content}</div>
            </div>
            <!-- Footer -->
            <div style="background:linear-gradient(135deg,#1e3a5f,#162d4a);padding:24px 20px;text-align:center;border-radius:0 0 0 0;">
              <p style="color:#c9a227;margin:0 0 6px;font-size:15px;font-weight:700;letter-spacing:0.5px;">National Computer Training Centre</p>
              <p style="color:#94a3b8;margin:0 0 4px;font-size:12px;">📧 nctcon6@gmail.com | 🌐 nctc.in.net</p>
              <p style="color:#94a3b8;margin:0 0 8px;font-size:12px;">📍 Malda, West Bengal, India</p>
              <div style="border-top:1px solid rgba(201,162,39,0.3);margin:12px 40px 0;padding-top:10px;">
                <p style="color:#64748b;margin:0;font-size:11px;">© ${new Date().getFullYear()} NCTC. All rights reserved.</p>
              </div>
            </div>
          </td>
          <td width="5" style="background:linear-gradient(180deg,#2d5a87,#1e3a5f);"></td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</td></tr></table>
</body>
</html>`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    if (!BREVO_API_KEY) throw new Error("BREVO_API_KEY not configured");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey, { auth: { autoRefreshToken: false, persistSession: false } });

    // Verify admin or co_admin or teacher
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Not authenticated");
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) throw new Error("Not authenticated");

    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
    const userRoles = (roles || []).map(r => r.role);
    const isAdmin = userRoles.includes("admin");
    const isCoAdmin = userRoles.includes("co_admin");
    const isTeacher = userRoles.includes("teacher");

    if (!isAdmin && !isCoAdmin && !isTeacher) throw new Error("Unauthorized");

    // If co_admin, check send_email permission
    if (isCoAdmin) {
      const { data: perm } = await supabase.from("co_admin_permissions")
        .select("can_access").eq("user_id", user.id).eq("section_key", "send_email").maybeSingle();
      if (!perm?.can_access) throw new Error("You don't have permission to send emails");
    }

    const { subject, message, recipientType, customEmails, attachments } = await req.json();
    if (!subject?.trim() || !message?.trim()) {
      return new Response(JSON.stringify({ error: "Subject and message are required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Gather recipients
    let recipients: { email: string; name: string }[] = [];

    if (recipientType === "custom" && customEmails?.length) {
      recipients = customEmails.map((e: string) => ({ email: e.trim(), name: e.trim() }));
    } else if (recipientType === "subscribers") {
      const { data: subscribers, error: subscriberError } = await supabase
        .from("promo_subscribers")
        .select("email")
        .eq("is_active", true);
      if (subscriberError) throw subscriberError;
      recipients = (subscribers || []).map((subscriber) => ({ email: subscriber.email, name: "" }));
    } else {
      let roleFilter: string[] = [];
      if (recipientType === "students") roleFilter = ["student"];
      else if (recipientType === "teachers") roleFilter = ["teacher"];
      else roleFilter = ["student", "teacher", "admin", "co_admin"];

      const { data: userIds } = await supabase.from("user_roles").select("user_id").in("role", roleFilter);
      if (userIds?.length) {
        const { data: profiles } = await supabase.from("profiles").select("email, full_name").in("user_id", userIds.map(u => u.user_id));
        recipients = (profiles || []).filter(p => p.email).map(p => ({ email: p.email!, name: p.full_name || "" }));
      }
    }

    if (!recipients.length) {
      return new Response(JSON.stringify({ error: "No recipients found" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Remove duplicates
    const seen = new Set<string>();
    recipients = recipients.filter(r => {
      const key = r.email.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const htmlContent = buildEmailHTML(message, subject);
    let sentCount = 0;
    let failedCount = 0;

    // Build Brevo attachment array from base64 data
    const brevoAttachments = (attachments || []).map((att: { name: string; content: string; contentType: string }) => ({
      name: att.name,
      content: att.content, // base64 string
    }));

    // Send in batches of 50
    const batchSize = 50;
    for (let i = 0; i < recipients.length; i += batchSize) {
      const batch = recipients.slice(i, i + batchSize);
      try {
        const emailPayload: Record<string, unknown> = {
          sender: { name: "NCTC", email: "noreply@nctc.in.net" },
          to: batch,
          subject,
          htmlContent,
        };
        if (brevoAttachments.length > 0) {
          emailPayload.attachment = brevoAttachments;
        }

        const res = await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: { "Content-Type": "application/json", "api-key": BREVO_API_KEY },
          body: JSON.stringify(emailPayload),
        });
        if (res.ok) {
          sentCount += batch.length;
        } else {
          const errText = await res.text();
          console.error("Brevo error:", errText);
          failedCount += batch.length;
        }
      } catch (e) {
        console.error("Send error:", e);
        failedCount += batch.length;
      }

      if (i + batchSize < recipients.length) {
        await new Promise(r => setTimeout(r, 500));
      }
    }

    // Log to database
    await supabase.from("admin_email_logs").insert({
      sender_id: user.id,
      recipients: recipients.map(r => r.email),
      recipient_type: recipientType,
      subject,
      message,
      status: failedCount === 0 ? "sent" : sentCount === 0 ? "failed" : "partial",
      sent_count: sentCount,
      failed_count: failedCount,
    });

    return new Response(JSON.stringify({ success: true, sentCount, failedCount, totalRecipients: recipients.length }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
