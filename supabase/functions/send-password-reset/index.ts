import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const BREVO_API_KEY = Deno.env.get("BREVO_API_KEY");
const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    if (!BREVO_API_KEY) throw new Error("BREVO_API_KEY not configured");
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { autoRefreshToken: false, persistSession: false } });

    const { email, recaptchaToken } = await req.json();
    if (!email) return new Response(JSON.stringify({ error: "Email is required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { data: profileData } = await supabase.from("profiles").select("id, full_name, user_id, email").eq("email", email).maybeSingle();
    if (!profileData) return new Response(JSON.stringify({ success: true, message: "If account exists, reset link sent." }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const resetToken = btoa(`${profileData.user_id}:${Date.now()}:${crypto.randomUUID()}`);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    await supabase.auth.admin.updateUserById(profileData.user_id, { user_metadata: { reset_token: resetToken, reset_token_expires: expiresAt } });

    const origin = req.headers.get("origin") || "https://nctc.lovable.app";
    const resetLink = `${origin}/reset-password?token=${encodeURIComponent(resetToken)}`;

    await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "Content-Type": "application/json", "api-key": BREVO_API_KEY },
      body: JSON.stringify({
        sender: { name: "NCTC Academy", email: "noreply@nctc.in.net" },
        to: [{ email, name: profileData.full_name }],
        subject: "Reset Your Password - NCTC Academy",
        htmlContent: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;"><div style="background:linear-gradient(135deg,#1e3a5f,#2d5a87);padding:40px;text-align:center;border-radius:16px 16px 0 0;"><h1 style="color:#fff;margin:0;">Password Reset Request</h1></div><div style="background:#fff;padding:40px;border-radius:0 0 16px 16px;"><p>Dear <strong>${profileData.full_name}</strong>,</p><p>Click the button below to reset your password:</p><div style="text-align:center;margin:30px 0;"><a href="${resetLink}" style="background:linear-gradient(135deg,#1e3a5f,#2d5a87);color:#fff;padding:14px 35px;border-radius:8px;text-decoration:none;font-weight:600;">Reset Password</a></div><p style="background:#fff3cd;padding:15px;border-radius:8px;color:#856404;font-size:13px;">⏰ This link expires in 1 hour.</p></div></div>`,
      }),
    });

    return new Response(JSON.stringify({ success: true, message: "Password reset email sent" }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error: any) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ error: error.message || "Failed to send reset email" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
