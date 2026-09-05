import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const BREVO_API_KEY = Deno.env.get("BREVO_API_KEY");
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const jsonResponse = (body: Record<string, unknown>, status = 200) => new Response(
  JSON.stringify(body),
  { status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    if (!BREVO_API_KEY) {
      return jsonResponse({ error: "Email service is not configured.", details: "BREVO_API_KEY is missing." }, 500);
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return jsonResponse({ error: "Not authenticated" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) return jsonResponse({ error: "Email service is not configured." }, 500);

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const token = authHeader.slice("Bearer ".length);
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user?.email) return jsonResponse({ error: "Not authenticated" }, 401);

    const { data: roles, error: rolesError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id);
    if (rolesError) throw new Error("Could not verify your email permissions.");

    const userRoles = (roles || []).map((role) => role.role);
    const isAdmin = userRoles.includes("admin");
    const isCoAdmin = userRoles.includes("co_admin");
    const isTeacher = userRoles.includes("teacher");
    if (!isAdmin && !isCoAdmin && !isTeacher) return jsonResponse({ error: "Unauthorized" }, 403);

    if (isCoAdmin) {
      const { data: permission } = await supabase
        .from("co_admin_permissions")
        .select("can_access")
        .eq("user_id", user.id)
        .eq("section_key", "send_email")
        .maybeSingle();
      if (!permission?.can_access) return jsonResponse({ error: "You don't have permission to send emails." }, 403);
    }

    const recipientName = user.user_metadata?.full_name || user.user_metadata?.name || "NCTC account holder";
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "Content-Type": "application/json", "api-key": BREVO_API_KEY },
      body: JSON.stringify({
        sender: { name: "NCTC", email: "noreply@nctc.in.net" },
        to: [{ email: user.email, name: recipientName }],
        subject: "NCTC email service test",
        htmlContent: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:28px;color:#1e3a5f;"><h1>NCTC email service test</h1><p>Hello ${recipientName},</p><p>This test confirms that NCTC can send email through Brevo. No action is required.</p><p style="color:#64748b;font-size:12px;">If this message was unexpected, you can safely ignore it.</p></div>`,
      }),
    });

    const responseText = await response.text();
    let providerBody: { messageId?: string; code?: string; message?: string } = {};
    try { providerBody = JSON.parse(responseText); } catch { /* Keep raw provider text below. */ }

    if (!response.ok) {
      const details = providerBody.message || providerBody.code || responseText.slice(0, 500) || "Brevo rejected the request.";
      console.error(`Brevo test email failed [${response.status}]: ${details}`);
      return jsonResponse({
        error: "Brevo rejected the test email.",
        details: `${details} (status ${response.status})`,
      }, response.status);
    }

    return jsonResponse({
      success: true,
      recipient: user.email,
      messageId: providerBody.messageId,
      statusMessage: "Brevo accepted the test email for delivery. Check your inbox and spam folder.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to send the test email.";
    console.error("Test email error:", message);
    return jsonResponse({ error: "Unable to send the test email.", details: message }, 500);
  }
});