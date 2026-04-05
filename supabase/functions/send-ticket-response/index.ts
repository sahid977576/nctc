import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { ticketId, response, adminName } = await req.json();

    if (!ticketId || !response) {
      return new Response(
        JSON.stringify({ error: "Ticket ID and response are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get ticket details
    const { data: ticket, error: ticketError } = await supabase
      .from("support_tickets")
      .select("*")
      .eq("id", ticketId)
      .single();

    if (ticketError || !ticket) {
      return new Response(
        JSON.stringify({ error: "Ticket not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Send response email
    const brevoApiKey = Deno.env.get("BREVO_API_KEY");
    if (brevoApiKey) {
      await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-key": brevoApiKey,
        },
        body: JSON.stringify({
          sender: { name: "NCTC Support", email: "noreply@nctc.in.net" },
          to: [{ email: ticket.user_email, name: ticket.user_name }],
          subject: `Re: ${ticket.ticket_number} - ${ticket.subject}`,
          htmlContent: `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f8f9fa;">
  <div style="background: linear-gradient(135deg, #1e3a5f 0%, #2d5a87 100%); color: white; padding: 30px; border-radius: 12px 12px 0 0; text-align: center;">
    <h1 style="margin: 0; font-size: 24px;">📩 Ticket Response</h1>
    <p style="margin: 10px 0 0; opacity: 0.9;">NCTC Support Team</p>
  </div>
  <div style="background: white; padding: 30px; border-radius: 0 0 12px 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
    <p style="font-size: 16px;">Dear <strong>${ticket.user_name}</strong>,</p>
    <p>We have reviewed your support ticket and here is our response:</p>
    
    <div style="background: #f0f4ff; border-left: 4px solid #1e3a5f; padding: 15px 20px; margin: 20px 0; border-radius: 0 8px 8px 0;">
      <p style="margin: 0 0 5px; font-size: 12px; color: #666;">Ticket: ${ticket.ticket_number}</p>
      <p style="margin: 0; font-size: 14px; font-weight: 600;">${ticket.subject}</p>
    </div>
    
    <div style="background: #f0fff4; border: 1px solid #bbf7d0; padding: 20px; border-radius: 8px; margin: 20px 0;">
      <p style="margin: 0 0 8px; font-weight: 600; color: #166534;">Response from ${adminName || 'NCTC Support'}:</p>
      <p style="margin: 0; font-size: 14px; color: #333; line-height: 1.6; white-space: pre-wrap;">${response}</p>
    </div>
    
    <p style="font-size: 14px; color: #666;">If you need further assistance, you can reach out to us through our AI assistant or contact us directly.</p>
    
    <hr style="border: none; border-top: 1px solid #eee; margin: 25px 0;">
    <p style="font-size: 12px; color: #999; text-align: center;">
      NCTC - National Computer Training Centre | Support System
    </p>
  </div>
</body>
</html>`,
        }),
      });
    }

    return new Response(
      JSON.stringify({ success: true }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error sending ticket response:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Failed to send response" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
