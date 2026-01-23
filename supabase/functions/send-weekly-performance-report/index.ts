import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const BREVO_API_KEY = Deno.env.get("BREVO_API_KEY");
const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    if (!BREVO_API_KEY) throw new Error("BREVO_API_KEY not configured");
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const { data: studentRoles } = await supabase.from("user_roles").select("user_id").eq("role", "student");
    if (!studentRoles?.length) return new Response(JSON.stringify({ message: "No students" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { data: profiles } = await supabase.from("profiles").select("id, user_id, full_name, email").in("user_id", studentRoles.map(r => r.user_id)).not("email", "is", null);
    if (!profiles?.length) return new Response(JSON.stringify({ message: "No profiles" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate() - 7);
    let sentCount = 0;

    for (const profile of profiles) {
      const { data: assignments } = await supabase.from("daily_assignments").select("ai_score, status").eq("student_id", profile.id).gte("created_at", weekAgo.toISOString());
      const completed = assignments?.filter(a => a.status === "completed") || [];
      const avgScore = completed.length ? Math.round(completed.reduce((sum, a) => sum + (a.ai_score || 0), 0) / completed.length) : 0;

      await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "Content-Type": "application/json", "api-key": BREVO_API_KEY },
        body: JSON.stringify({
          sender: { name: "NCTC", email: "noreply@nctc.in.net" },
          to: [{ email: profile.email, name: profile.full_name }],
          subject: `📊 Weekly Report - ${avgScore}% Average Score`,
          htmlContent: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;"><div style="background:linear-gradient(135deg,#1e3a5f,#2d5a87);padding:30px;text-align:center;border-radius:12px 12px 0 0;color:white;"><h1>📊 Weekly Performance Report</h1><p>Hello, ${profile.full_name}!</p></div><div style="background:#f8fafc;padding:30px;border-radius:0 0 12px 12px;"><div style="background:white;padding:20px;border-radius:8px;text-align:center;"><div style="font-size:32px;font-weight:bold;color:#1e3a5f;">${avgScore}%</div><div style="color:#64748b;">Average Score</div></div><p style="text-align:center;margin-top:20px;"><a href="https://nctc.lovable.app/student/analytics" style="background:#1e3a5f;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;">View Full Analytics</a></p></div></div>`,
        }),
      });
      sentCount++;
    }

    return new Response(JSON.stringify({ success: true, sentCount }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
