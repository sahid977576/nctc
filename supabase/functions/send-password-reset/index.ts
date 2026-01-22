import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "https://esm.sh/resend@2.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface PasswordResetRequest {
  email: string;
  recaptchaToken?: string;
}

// Rate limiting settings
const MAX_RESET_ATTEMPTS = 3;
const RATE_LIMIT_WINDOW_MINUTES = 60;

// Verify reCAPTCHA token
async function verifyRecaptcha(token: string): Promise<boolean> {
  const secretKey = Deno.env.get("RECAPTCHA_SECRET_KEY");
  if (!secretKey) {
    console.warn("RECAPTCHA_SECRET_KEY not configured, skipping verification");
    return true;
  }

  try {
    const response = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `secret=${secretKey}&response=${token}`,
    });

    const data = await response.json();
    return data.success === true;
  } catch (error) {
    console.error("reCAPTCHA verification failed:", error);
    return false;
  }
}

// Check rate limit for password reset
async function checkRateLimit(
  supabase: any,
  email: string
): Promise<{ allowed: boolean; remainingMinutes?: number }> {
  const identifier = `password_reset:${email.toLowerCase()}`;
  const now = new Date();
  const windowStart = new Date(now.getTime() - RATE_LIMIT_WINDOW_MINUTES * 60 * 1000);

  const { data: attempt } = await supabase
    .from("login_attempts")
    .select("*")
    .eq("identifier", identifier)
    .maybeSingle();

  if (attempt) {
    const lastAttempt = new Date(attempt.last_attempt_at);
    
    // If last attempt was outside the window, reset count
    if (lastAttempt < windowStart) {
      await supabase
        .from("login_attempts")
        .update({ attempt_count: 1, last_attempt_at: now.toISOString(), locked_until: null })
        .eq("identifier", identifier);
      return { allowed: true };
    }

    // Check if within rate limit
    if (attempt.attempt_count >= MAX_RESET_ATTEMPTS) {
      const remainingMinutes = Math.ceil(
        (RATE_LIMIT_WINDOW_MINUTES * 60 * 1000 - (now.getTime() - lastAttempt.getTime())) / (1000 * 60)
      );
      return { allowed: false, remainingMinutes };
    }

    // Increment count
    await supabase
      .from("login_attempts")
      .update({ attempt_count: attempt.attempt_count + 1, last_attempt_at: now.toISOString() })
      .eq("identifier", identifier);
    return { allowed: true };
  }

  // Create new record
  await supabase.from("login_attempts").insert({
    identifier,
    attempt_count: 1,
    last_attempt_at: now.toISOString(),
  });
  return { allowed: true };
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

    const { email, recaptchaToken }: PasswordResetRequest = await req.json();

    if (!email) {
      return new Response(
        JSON.stringify({ error: "Email is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verify reCAPTCHA
    if (recaptchaToken) {
      const isValidCaptcha = await verifyRecaptcha(recaptchaToken);
      if (!isValidCaptcha) {
        return new Response(
          JSON.stringify({ error: "reCAPTCHA verification failed. Please try again." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Check rate limit
    const rateLimitResult = await checkRateLimit(supabase, email);
    if (!rateLimitResult.allowed) {
      return new Response(
        JSON.stringify({ 
          error: `Too many password reset requests. Please wait ${rateLimitResult.remainingMinutes} minute${rateLimitResult.remainingMinutes! > 1 ? 's' : ''} before trying again.` 
        }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Find user by email in profiles
    const { data: profileData } = await supabase
      .from("profiles")
      .select("id, full_name, user_id, email")
      .eq("email", email)
      .maybeSingle();

    if (!profileData) {
      // Don't reveal if email exists or not for security
      return new Response(
        JSON.stringify({ success: true, message: "If an account exists with this email, a reset link will be sent." }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Generate a reset token (simple implementation using timestamp + random)
    const resetToken = btoa(`${profileData.user_id}:${Date.now()}:${crypto.randomUUID()}`);
    
    // Store the reset token with expiration (1 hour)
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    
    // We'll store token in user metadata temporarily
    const { error: updateError } = await supabase.auth.admin.updateUserById(
      profileData.user_id,
      {
        user_metadata: {
          reset_token: resetToken,
          reset_token_expires: expiresAt,
        },
      }
    );

    if (updateError) {
      console.error("Error storing reset token:", updateError);
      throw new Error("Failed to generate reset token");
    }

    // Get the app URL from the request origin header
    const origin = req.headers.get("origin") || "https://mzcucgeaigmwxeyxvwwm.lovableproject.com";
    const resetLink = `${origin}/reset-password?token=${encodeURIComponent(resetToken)}`;

    // Send reset email via Resend
    const emailResponse = await resend.emails.send({
      from: "NCTC Academy <onboarding@resend.dev>",
      to: [email],
      subject: "Reset Your Password - NCTC Academy",
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 0; background-color: #f4f7fa;">
          <div style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
            <div style="background: linear-gradient(135deg, #1e3a5f 0%, #2d5a87 100%); border-radius: 16px 16px 0 0; padding: 40px 30px; text-align: center;">
              <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 600;">Password Reset Request</h1>
              <p style="color: #c9a227; margin: 10px 0 0; font-size: 16px;">NCTC Academy</p>
            </div>
            
            <div style="background-color: #ffffff; padding: 40px 30px; border-radius: 0 0 16px 16px; box-shadow: 0 4px 20px rgba(0,0,0,0.1);">
              <p style="color: #333; font-size: 16px; line-height: 1.6; margin: 0 0 20px;">
                Dear <strong>${profileData.full_name}</strong>,
              </p>
              
              <p style="color: #555; font-size: 15px; line-height: 1.6; margin: 0 0 25px;">
                We received a request to reset your password for your NCTC Academy account. Click the button below to create a new password:
              </p>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${resetLink}" 
                   style="display: inline-block; background: linear-gradient(135deg, #1e3a5f 0%, #2d5a87 100%); color: #ffffff; text-decoration: none; padding: 14px 35px; border-radius: 8px; font-size: 16px; font-weight: 600; box-shadow: 0 4px 15px rgba(30,58,95,0.3);">
                  Reset Password
                </a>
              </div>
              
              <div style="background-color: #fff3cd; border-radius: 8px; padding: 15px; margin: 20px 0;">
                <p style="color: #856404; font-size: 13px; margin: 0;">
                  ⏰ <strong>Note:</strong> This link will expire in 1 hour for security purposes.
                </p>
              </div>
              
              <p style="color: #555; font-size: 14px; line-height: 1.6; margin: 20px 0;">
                If you didn't request a password reset, you can safely ignore this email. Your password will remain unchanged.
              </p>
              
              <div style="border-top: 1px solid #eee; padding-top: 20px; margin-top: 25px;">
                <p style="color: #999; font-size: 12px; margin: 0;">
                  If the button doesn't work, copy and paste this link into your browser:<br>
                  <a href="${resetLink}" style="color: #2d5a87; word-break: break-all;">${resetLink}</a>
                </p>
              </div>
              
              <p style="color: #333; font-size: 14px; margin: 25px 0 0;">
                Best regards,<br>
                <strong style="color: #1e3a5f;">NCTC Academy Team</strong>
              </p>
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

    console.log("Password reset email sent:", emailResponse);

    return new Response(
      JSON.stringify({ success: true, message: "Password reset email sent successfully" }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: any) {
    console.error("Password reset error:", error);
    return new Response(
      JSON.stringify({ error: error.message || "Failed to send password reset email" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
