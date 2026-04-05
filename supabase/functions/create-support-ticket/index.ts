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
    const { userName, userEmail, userPhone, subject, description, conversationHistory } = await req.json();

    if (!userName || !userEmail || !subject || !description) {
      return new Response(
        JSON.stringify({ error: "Name, email, subject, and description are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Generate ticket number
    const { data: ticketNumData, error: ticketNumError } = await supabase.rpc("generate_ticket_number");
    if (ticketNumError) throw ticketNumError;

    const ticketNumber = ticketNumData;

    // Determine priority based on keywords
    let priority = "medium";
    const lowerDesc = (description + " " + subject).toLowerCase();
    if (lowerDesc.includes("urgent") || lowerDesc.includes("emergency") || lowerDesc.includes("critical") || lowerDesc.includes("not working")) {
      priority = "high";
    } else if (lowerDesc.includes("payment") || lowerDesc.includes("certificate") || lowerDesc.includes("refund")) {
      priority = "high";
    } else if (lowerDesc.includes("question") || lowerDesc.includes("info") || lowerDesc.includes("enquiry")) {
      priority = "low";
    }

    // Insert ticket
    const { data: ticket, error: insertError } = await supabase
      .from("support_tickets")
      .insert({
        ticket_number: ticketNumber,
        user_name: userName,
        user_email: userEmail,
        user_phone: userPhone || null,
        subject,
        description,
        conversation_history: conversationHistory || [],
        priority,
      })
      .select()
      .single();

    if (insertError) throw insertError;

    // Send confirmation email via Brevo
    const brevoApiKey = Deno.env.get("BREVO_API_KEY");
    if (brevoApiKey) {
      try {
        await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "api-key": brevoApiKey,
          },
          body: JSON.stringify({
            sender: { name: "NCTC Support", email: "noreply@nctc.in.net" },
            to: [{ email: userEmail, name: userName }],
            subject: `Support Ticket Created - ${ticketNumber}`,
            htmlContent: `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f8f9fa;">
  <div style="background: linear-gradient(135deg, #1e3a5f 0%, #2d5a87 100%); color: white; padding: 30px; border-radius: 12px 12px 0 0; text-align: center;">
    <h1 style="margin: 0; font-size: 24px;">🎫 Support Ticket Created</h1>
    <p style="margin: 10px 0 0; opacity: 0.9;">NCTC - National Computer Training Centre</p>
  </div>
  <div style="background: white; padding: 30px; border-radius: 0 0 12px 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
    <p style="font-size: 16px;">Dear <strong>${userName}</strong>,</p>
    <p>Your support ticket has been successfully created. Our team will review your issue and get back to you as soon as possible.</p>
    
    <div style="background: #f0f4ff; border-left: 4px solid #1e3a5f; padding: 15px 20px; margin: 20px 0; border-radius: 0 8px 8px 0;">
      <p style="margin: 0 0 5px; font-size: 14px; color: #666;">Ticket Number</p>
      <p style="margin: 0; font-size: 22px; font-weight: bold; color: #1e3a5f; letter-spacing: 1px;">${ticketNumber}</p>
    </div>
    
    <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
      <tr>
        <td style="padding: 8px 12px; border-bottom: 1px solid #eee; color: #666; width: 120px;">Subject:</td>
        <td style="padding: 8px 12px; border-bottom: 1px solid #eee; font-weight: 500;">${subject}</td>
      </tr>
      <tr>
        <td style="padding: 8px 12px; border-bottom: 1px solid #eee; color: #666;">Priority:</td>
        <td style="padding: 8px 12px; border-bottom: 1px solid #eee;">
          <span style="background: ${priority === 'high' ? '#fee2e2' : priority === 'medium' ? '#fef3c7' : '#d1fae5'}; color: ${priority === 'high' ? '#dc2626' : priority === 'medium' ? '#d97706' : '#059669'}; padding: 2px 10px; border-radius: 12px; font-size: 13px; font-weight: 500;">${priority.toUpperCase()}</span>
        </td>
      </tr>
      <tr>
        <td style="padding: 8px 12px; border-bottom: 1px solid #eee; color: #666;">Status:</td>
        <td style="padding: 8px 12px; border-bottom: 1px solid #eee; color: #059669; font-weight: 500;">Open</td>
      </tr>
    </table>
    
    <div style="background: #fafafa; padding: 15px; border-radius: 8px; margin: 20px 0;">
      <p style="margin: 0 0 8px; font-weight: 600; font-size: 14px;">Problem Description:</p>
      <p style="margin: 0; font-size: 14px; color: #444; line-height: 1.6;">${description}</p>
    </div>
    
    <p style="font-size: 14px; color: #666; margin-top: 20px;">Please save your ticket number for future reference. You will receive an email when our team responds to your ticket.</p>
    
    <hr style="border: none; border-top: 1px solid #eee; margin: 25px 0;">
    <p style="font-size: 12px; color: #999; text-align: center; margin: 0;">
      NCTC - National Computer Training Centre | Support System<br>
      This is an automated email. Please do not reply directly.
    </p>
  </div>
</body>
</html>`,
          }),
        });
      } catch (emailError) {
        console.error("Failed to send confirmation email:", emailError);
      }

      // Also notify admin
      try {
        // Get admin emails
        const { data: adminRoles } = await supabase
          .from("user_roles")
          .select("user_id")
          .eq("role", "admin");

        if (adminRoles && adminRoles.length > 0) {
          const adminUserIds = adminRoles.map((r: any) => r.user_id);
          const { data: adminProfiles } = await supabase
            .from("profiles")
            .select("id, email, full_name, user_id")
            .in("user_id", adminUserIds);

          if (adminProfiles) {
            // Create notifications for all admins
            const notifications = adminProfiles.map((admin: any) => ({
              user_id: admin.id,
              title: "🎫 New Support Ticket",
              message: `New ticket ${ticketNumber} from ${userName}: ${subject}`,
              type: "support_ticket",
              link: "/admin/support-tickets",
              metadata: { ticket_id: ticket.id, ticket_number: ticketNumber },
            }));
            await supabase.from("user_notifications").insert(notifications);

            // Send email to first admin
            const adminEmail = adminProfiles.find((a: any) => a.email)?.email;
            if (adminEmail) {
              await fetch("https://api.brevo.com/v3/smtp/email", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "api-key": brevoApiKey,
                },
                body: JSON.stringify({
                  sender: { name: "NCTC Support", email: "noreply@nctc.in.net" },
                  to: [{ email: adminEmail }],
                  subject: `🎫 New Support Ticket: ${ticketNumber} - ${subject}`,
                  htmlContent: `
<html><body style="font-family: Arial, sans-serif; padding: 20px;">
  <h2>New Support Ticket Raised</h2>
  <p><strong>Ticket:</strong> ${ticketNumber}</p>
  <p><strong>From:</strong> ${userName} (${userEmail})</p>
  <p><strong>Subject:</strong> ${subject}</p>
  <p><strong>Priority:</strong> ${priority.toUpperCase()}</p>
  <p><strong>Description:</strong></p>
  <div style="background: #f5f5f5; padding: 15px; border-radius: 8px;">${description}</div>
  <p style="margin-top: 20px;">Please login to the admin panel to respond.</p>
</body></html>`,
                }),
              });
            }
          }
        }
      } catch (notifyError) {
        console.error("Failed to notify admin:", notifyError);
      }
    }

    return new Response(
      JSON.stringify({ success: true, ticketNumber, ticketId: ticket.id }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error creating support ticket:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Failed to create ticket" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
