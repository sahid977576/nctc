import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const BREVO_API_KEY = Deno.env.get("BREVO_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ContactNotificationRequest {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    if (!BREVO_API_KEY) {
      throw new Error("BREVO_API_KEY not configured");
    }

    const { name, email, phone, subject, message }: ContactNotificationRequest = await req.json();

    // Get admin email from settings
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { data: settings } = await supabase
      .from("payment_settings")
      .select("setting_value")
      .eq("setting_key", "institute_email")
      .single();

    const adminEmail = settings?.setting_value || "nctcon6@gmail.com";

    // Get institute name for branding
    const { data: nameSettings } = await supabase
      .from("payment_settings")
      .select("setting_value")
      .eq("setting_key", "institute_name")
      .single();

    const instituteName = nameSettings?.setting_value || "National Computer Training Centre";

    // Send notification to admin
    const adminEmailResponse = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: { name: "NCTC Contact Form", email: "noreply@nctc.in.net" },
        to: [{ email: adminEmail }],
        subject: `New Contact Form Submission: ${subject}`,
        htmlContent: `
          <!DOCTYPE html>
          <html>
          <head>
            <style>
              body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 20px; }
              .header { background: linear-gradient(135deg, #1e3a5f, #2d5a87); color: white; padding: 20px; border-radius: 8px 8px 0 0; }
              .content { background: #f9fafb; padding: 20px; border: 1px solid #e5e7eb; }
              .field { margin-bottom: 15px; }
              .label { font-weight: bold; color: #1e3a5f; }
              .value { margin-top: 5px; padding: 10px; background: white; border-radius: 4px; border: 1px solid #e5e7eb; }
              .message-box { white-space: pre-wrap; }
              .footer { text-align: center; padding: 15px; color: #6b7280; font-size: 12px; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <h2 style="margin: 0;">📬 New Contact Form Submission</h2>
                <p style="margin: 10px 0 0 0; opacity: 0.9;">Someone has reached out through your website</p>
              </div>
              <div class="content">
                <div class="field">
                  <div class="label">👤 Name</div>
                  <div class="value">${name}</div>
                </div>
                <div class="field">
                  <div class="label">📧 Email</div>
                  <div class="value"><a href="mailto:${email}">${email}</a></div>
                </div>
                ${phone ? `
                <div class="field">
                  <div class="label">📱 Phone</div>
                  <div class="value"><a href="tel:${phone}">${phone}</a></div>
                </div>
                ` : ''}
                <div class="field">
                  <div class="label">📋 Subject</div>
                  <div class="value">${subject}</div>
                </div>
                <div class="field">
                  <div class="label">💬 Message</div>
                  <div class="value message-box">${message}</div>
                </div>
              </div>
              <div class="footer">
                <p>This email was sent from the NCTC website contact form.</p>
                <p>You can view and manage all submissions in your <a href="https://nctc.lovable.app/admin/contact-submissions">Admin Panel</a></p>
              </div>
            </div>
          </body>
          </html>
        `,
      }),
    });

    const adminData = await adminEmailResponse.json();
    if (!adminEmailResponse.ok) {
      console.error("Failed to send admin notification:", adminData);
    }

    // Send auto-reply to the person who submitted the form
    const autoReplyResponse = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: { name: "NCTC", email: "noreply@nctc.in.net" },
        to: [{ email: email, name: name }],
        subject: `Thank you for contacting ${instituteName}`,
        htmlContent: `
          <!DOCTYPE html>
          <html>
          <head>
            <style>
              body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 20px; }
              .header { background: linear-gradient(135deg, #1e3a5f, #2d5a87); color: white; padding: 30px; border-radius: 8px 8px 0 0; text-align: center; }
              .content { background: #f9fafb; padding: 30px; border: 1px solid #e5e7eb; }
              .message-summary { background: white; padding: 20px; border-radius: 8px; border: 1px solid #e5e7eb; margin: 20px 0; }
              .footer { text-align: center; padding: 20px; color: #6b7280; font-size: 12px; background: #1e3a5f; border-radius: 0 0 8px 8px; }
              .footer a { color: #60a5fa; }
              .cta { text-align: center; margin: 25px 0; }
              .cta a { background: linear-gradient(135deg, #1e3a5f, #2d5a87); color: white; padding: 12px 30px; border-radius: 6px; text-decoration: none; font-weight: bold; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <h1 style="margin: 0; font-size: 24px;">Thank You for Reaching Out!</h1>
                <p style="margin: 15px 0 0 0; opacity: 0.9;">${instituteName}</p>
              </div>
              <div class="content">
                <p>Dear <strong>${name}</strong>,</p>
                <p>Thank you for contacting us! We have received your message and our team will get back to you as soon as possible, usually within 24-48 hours.</p>
                
                <div class="message-summary">
                  <h3 style="margin-top: 0; color: #1e3a5f;">📋 Your Message Summary</h3>
                  <p><strong>Subject:</strong> ${subject}</p>
                  <p><strong>Message:</strong></p>
                  <p style="white-space: pre-wrap; color: #4b5563;">${message}</p>
                </div>
                
                <p>In the meantime, feel free to explore our courses and programs on our website.</p>
                
                <div class="cta">
                  <a href="https://nctc.lovable.app/courses">View Our Courses</a>
                </div>
                
                <p>If you have any urgent queries, you can reach us at:</p>
                <ul>
                  <li>📧 Email: <a href="mailto:${adminEmail}">${adminEmail}</a></li>
                </ul>
                
                <p>Best regards,<br><strong>The NCTC Team</strong></p>
              </div>
              <div class="footer">
                <p style="color: white; margin: 0;">${instituteName}</p>
                <p style="margin: 10px 0;"><a href="https://nctc.lovable.app">Visit our website</a></p>
                <p style="color: #9ca3af; font-size: 11px;">This is an automated response. Please do not reply directly to this email.</p>
              </div>
            </div>
          </body>
          </html>
        `,
      }),
    });

    const autoReplyData = await autoReplyResponse.json();
    console.log("Admin notification sent:", adminData);
    console.log("Auto-reply sent to:", email, autoReplyData);

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error sending contact notification:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
