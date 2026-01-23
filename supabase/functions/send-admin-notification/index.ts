import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const BREVO_API_KEY = Deno.env.get("BREVO_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    if (!BREVO_API_KEY) throw new Error("BREVO_API_KEY not configured");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey, { auth: { autoRefreshToken: false, persistSession: false } });

    const { type, studentName, studentEmail, rollNumber, courseName, amount } = await req.json();
    if (!type || !studentName || !studentEmail) return new Response(JSON.stringify({ error: "Missing required fields" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { data: adminRoles } = await supabase.from("user_roles").select("user_id").eq("role", "admin");
    if (!adminRoles?.length) return new Response(JSON.stringify({ success: true, message: "No admins to notify" }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { data: adminProfiles } = await supabase.from("profiles").select("email, full_name").in("user_id", adminRoles.map(r => r.user_id));
    const adminEmails = (adminProfiles || []).filter(p => p.email).map(p => ({ email: p.email!, name: p.full_name || "Admin" }));
    if (!adminEmails.length) return new Response(JSON.stringify({ success: true, message: "No admin emails" }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const origin = req.headers.get("origin") || "https://nctc.lovable.app";
    const currentDate = new Date().toLocaleDateString('en-IN', { dateStyle: 'long' });
    
    let subject = "", color = "#28a745", title = "";
    if (type === "student_registration") { subject = `📋 New Student Registration - ${studentName}`; title = "🎉 New Student Registered!"; }
    else if (type === "enrollment") { subject = `📚 New Course Enrollment - ${studentName}`; title = "📖 New Course Enrollment!"; color = "#007bff"; }
    else if (type === "payment") { subject = `💰 Payment Received - ${studentName}`; title = "💳 Payment Received!"; }

    await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "Content-Type": "application/json", "api-key": BREVO_API_KEY },
      body: JSON.stringify({
        sender: { name: "NCTC Academy", email: "noreply@nctc.in.net" },
        to: adminEmails,
        subject,
        htmlContent: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;"><div style="background:linear-gradient(135deg,#1e3a5f,#2d5a87);padding:30px;text-align:center;border-radius:16px 16px 0 0;"><h1 style="color:#fff;margin:0;">NCTC Admin Notification</h1></div><div style="background:#fff;padding:30px;border-radius:0 0 16px 16px;"><div style="background:${color};padding:20px;border-radius:12px;text-align:center;margin-bottom:20px;"><h2 style="color:#fff;margin:0;">${title}</h2></div><p><strong>Student:</strong> ${studentName}</p><p><strong>Email:</strong> ${studentEmail}</p>${rollNumber ? `<p><strong>Roll:</strong> ${rollNumber}</p>` : ''}${courseName ? `<p><strong>Course:</strong> ${courseName}</p>` : ''}${amount ? `<p><strong>Amount:</strong> ₹${amount.toLocaleString('en-IN')}</p>` : ''}<p><strong>Date:</strong> ${currentDate}</p><div style="text-align:center;margin-top:20px;"><a href="${origin}/admin" style="background:#1e3a5f;color:#fff;padding:12px 30px;border-radius:8px;text-decoration:none;">View in Dashboard</a></div></div></div>`,
      }),
    });

    return new Response(JSON.stringify({ success: true }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error: any) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
