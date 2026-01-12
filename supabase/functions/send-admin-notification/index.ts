import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "https://esm.sh/resend@2.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface AdminNotificationRequest {
  type: "student_registration" | "enrollment" | "payment";
  studentName: string;
  studentEmail: string;
  rollNumber?: string;
  courseName?: string;
  amount?: number;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const { type, studentName, studentEmail, rollNumber, courseName, amount }: AdminNotificationRequest = await req.json();

    if (!type || !studentName || !studentEmail) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get admin emails
    const { data: adminRoles } = await supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "admin");

    if (!adminRoles || adminRoles.length === 0) {
      console.log("No admins found to notify");
      return new Response(
        JSON.stringify({ success: true, message: "No admins to notify" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const adminUserIds = adminRoles.map(r => r.user_id);
    
    const { data: adminProfiles } = await supabase
      .from("profiles")
      .select("email, full_name")
      .in("user_id", adminUserIds);

    if (!adminProfiles || adminProfiles.length === 0) {
      console.log("No admin profiles found");
      return new Response(
        JSON.stringify({ success: true, message: "No admin emails found" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const adminEmails = adminProfiles.filter(p => p.email).map(p => p.email!);
    
    if (adminEmails.length === 0) {
      console.log("No admin emails available");
      return new Response(
        JSON.stringify({ success: true, message: "No admin emails available" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let subject = "";
    let bodyContent = "";
    const origin = req.headers.get("origin") || "https://mzcucgeaigmwxeyxvwwm.lovableproject.com";
    const currentDate = new Date().toLocaleDateString('en-IN', { dateStyle: 'long' });
    const currentTime = new Date().toLocaleTimeString('en-IN', { timeStyle: 'short' });

    if (type === "student_registration") {
      subject = `📋 New Student Registration - ${studentName}`;
      bodyContent = `
        <div style="background: linear-gradient(135deg, #28a745 0%, #20c997 100%); border-radius: 12px; padding: 20px; margin: 20px 0; text-align: center;">
          <h2 style="color: #ffffff; margin: 0; font-size: 24px;">🎉 New Student Registered!</h2>
        </div>
        
        <div style="background: #f8f9fa; border-radius: 12px; padding: 25px; margin: 20px 0; border-left: 4px solid #28a745;">
          <h3 style="color: #1e3a5f; margin: 0 0 15px; font-size: 16px;">Student Details:</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 10px 0; color: #666; font-size: 14px; width: 120px;">Name:</td>
              <td style="padding: 10px 0; color: #333; font-size: 14px; font-weight: 600;">${studentName}</td>
            </tr>
            <tr>
              <td style="padding: 10px 0; color: #666; font-size: 14px;">Email:</td>
              <td style="padding: 10px 0; color: #333; font-size: 14px;">${studentEmail}</td>
            </tr>
            ${rollNumber ? `
            <tr>
              <td style="padding: 10px 0; color: #666; font-size: 14px;">Roll Number:</td>
              <td style="padding: 10px 0; color: #333; font-size: 14px; font-weight: 700; font-family: monospace;">${rollNumber}</td>
            </tr>
            ` : ''}
            ${courseName ? `
            <tr>
              <td style="padding: 10px 0; color: #666; font-size: 14px;">Course:</td>
              <td style="padding: 10px 0; color: #333; font-size: 14px;">${courseName}</td>
            </tr>
            ` : ''}
            <tr>
              <td style="padding: 10px 0; color: #666; font-size: 14px;">Registered:</td>
              <td style="padding: 10px 0; color: #333; font-size: 14px;">${currentDate} at ${currentTime}</td>
            </tr>
          </table>
        </div>
      `;
    } else if (type === "enrollment") {
      subject = `📚 New Course Enrollment - ${studentName}`;
      bodyContent = `
        <div style="background: linear-gradient(135deg, #007bff 0%, #0056b3 100%); border-radius: 12px; padding: 20px; margin: 20px 0; text-align: center;">
          <h2 style="color: #ffffff; margin: 0; font-size: 24px;">📖 New Course Enrollment!</h2>
        </div>
        
        <div style="background: #f8f9fa; border-radius: 12px; padding: 25px; margin: 20px 0; border-left: 4px solid #007bff;">
          <h3 style="color: #1e3a5f; margin: 0 0 15px; font-size: 16px;">Enrollment Details:</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 10px 0; color: #666; font-size: 14px; width: 120px;">Student:</td>
              <td style="padding: 10px 0; color: #333; font-size: 14px; font-weight: 600;">${studentName}</td>
            </tr>
            <tr>
              <td style="padding: 10px 0; color: #666; font-size: 14px;">Email:</td>
              <td style="padding: 10px 0; color: #333; font-size: 14px;">${studentEmail}</td>
            </tr>
            ${rollNumber ? `
            <tr>
              <td style="padding: 10px 0; color: #666; font-size: 14px;">Roll Number:</td>
              <td style="padding: 10px 0; color: #333; font-size: 14px; font-weight: 700; font-family: monospace;">${rollNumber}</td>
            </tr>
            ` : ''}
            <tr>
              <td style="padding: 10px 0; color: #666; font-size: 14px;">Course:</td>
              <td style="padding: 10px 0; color: #333; font-size: 14px; font-weight: 600;">${courseName || 'N/A'}</td>
            </tr>
            ${amount !== undefined ? `
            <tr>
              <td style="padding: 10px 0; color: #666; font-size: 14px;">Amount:</td>
              <td style="padding: 10px 0; color: #28a745; font-size: 14px; font-weight: 700;">₹${amount.toLocaleString('en-IN')}</td>
            </tr>
            ` : ''}
            <tr>
              <td style="padding: 10px 0; color: #666; font-size: 14px;">Date:</td>
              <td style="padding: 10px 0; color: #333; font-size: 14px;">${currentDate} at ${currentTime}</td>
            </tr>
          </table>
        </div>
      `;
    } else if (type === "payment") {
      subject = `💰 Payment Received - ${studentName}`;
      bodyContent = `
        <div style="background: linear-gradient(135deg, #28a745 0%, #20c997 100%); border-radius: 12px; padding: 20px; margin: 20px 0; text-align: center;">
          <h2 style="color: #ffffff; margin: 0; font-size: 24px;">💳 Payment Received!</h2>
        </div>
        
        <div style="background: #f8f9fa; border-radius: 12px; padding: 25px; margin: 20px 0; border-left: 4px solid #28a745;">
          <h3 style="color: #1e3a5f; margin: 0 0 15px; font-size: 16px;">Payment Details:</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 10px 0; color: #666; font-size: 14px; width: 120px;">Student:</td>
              <td style="padding: 10px 0; color: #333; font-size: 14px; font-weight: 600;">${studentName}</td>
            </tr>
            <tr>
              <td style="padding: 10px 0; color: #666; font-size: 14px;">Course:</td>
              <td style="padding: 10px 0; color: #333; font-size: 14px;">${courseName || 'N/A'}</td>
            </tr>
            <tr>
              <td style="padding: 10px 0; color: #666; font-size: 14px;">Amount:</td>
              <td style="padding: 10px 0; color: #28a745; font-size: 16px; font-weight: 700;">₹${amount?.toLocaleString('en-IN') || '0'}</td>
            </tr>
            <tr>
              <td style="padding: 10px 0; color: #666; font-size: 14px;">Date:</td>
              <td style="padding: 10px 0; color: #333; font-size: 14px;">${currentDate} at ${currentTime}</td>
            </tr>
          </table>
        </div>
      `;
    }

    const emailResponse = await resend.emails.send({
      from: "NCTC Academy <onboarding@resend.dev>",
      to: adminEmails,
      subject: subject,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 0; background-color: #f4f7fa;">
          <div style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
            <div style="background: linear-gradient(135deg, #1e3a5f 0%, #2d5a87 100%); border-radius: 16px 16px 0 0; padding: 30px; text-align: center;">
              <h1 style="color: #ffffff; margin: 0; font-size: 22px; font-weight: 600;">NCTC Admin Notification</h1>
            </div>
            
            <div style="background-color: #ffffff; padding: 30px; border-radius: 0 0 16px 16px; box-shadow: 0 4px 20px rgba(0,0,0,0.1);">
              ${bodyContent}
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${origin}/admin" 
                   style="display: inline-block; background: linear-gradient(135deg, #1e3a5f 0%, #2d5a87 100%); color: #ffffff; text-decoration: none; padding: 12px 30px; border-radius: 8px; font-size: 14px; font-weight: 600;">
                  View in Admin Dashboard
                </a>
              </div>
            </div>
            
            <div style="text-align: center; padding: 20px;">
              <p style="color: #999; font-size: 12px; margin: 0;">
                © ${new Date().getFullYear()} National Computer Training Centre. All rights reserved.
              </p>
            </div>
          </div>
        </body>
        </html>
      `,
    });

    console.log("Admin notification email sent:", emailResponse);

    return new Response(
      JSON.stringify({ success: true, emailResponse }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("Error sending admin notification:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
