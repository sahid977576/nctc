import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface LoginRequest {
  userId: string;
  password: string;
  recaptchaToken?: string;
  deviceInfo?: {
    device: string;
    browser: string;
    os: string;
  };
}

const ADMIN_ID = "Sahid293570@";
const ADMIN_PASSWORD = "Sahid9775@";
const ADMIN_EMAIL = "admin@nctc.edu.in";
const MAX_ATTEMPTS = 5;
const LOCKOUT_DURATION_MINUTES = 15;

async function verifyRecaptcha(token: string): Promise<boolean> {
  const secretKey = Deno.env.get("RECAPTCHA_SECRET_KEY");
  if (!secretKey) return true;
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

async function checkAndUpdateLoginAttempts(
  supabase: any,
  identifier: string,
  isSuccess: boolean
): Promise<{ isLocked: boolean; remainingMinutes?: number; attemptsLeft?: number }> {
  const { data: attempt } = await supabase
    .from("login_attempts")
    .select("*")
    .eq("identifier", identifier)
    .maybeSingle();

  const now = new Date();

  if (attempt) {
    if (attempt.locked_until && new Date(attempt.locked_until) > now) {
      const remainingMinutes = Math.ceil(
        (new Date(attempt.locked_until).getTime() - now.getTime()) / (1000 * 60)
      );
      return { isLocked: true, remainingMinutes };
    }

    if (attempt.locked_until && new Date(attempt.locked_until) <= now) {
      if (isSuccess) {
        await supabase.from("login_attempts").update({ attempt_count: 0, locked_until: null, last_attempt_at: now.toISOString() }).eq("identifier", identifier);
        return { isLocked: false };
      } else {
        await supabase.from("login_attempts").update({ attempt_count: 1, locked_until: null, last_attempt_at: now.toISOString() }).eq("identifier", identifier);
        return { isLocked: false, attemptsLeft: MAX_ATTEMPTS - 1 };
      }
    }

    if (isSuccess) {
      await supabase.from("login_attempts").update({ attempt_count: 0, locked_until: null, last_attempt_at: now.toISOString() }).eq("identifier", identifier);
      return { isLocked: false };
    }

    const newCount = attempt.attempt_count + 1;
    const shouldLock = newCount >= MAX_ATTEMPTS;
    const lockUntil = shouldLock ? new Date(now.getTime() + LOCKOUT_DURATION_MINUTES * 60 * 1000).toISOString() : null;

    await supabase.from("login_attempts").update({ attempt_count: newCount, locked_until: lockUntil, last_attempt_at: now.toISOString() }).eq("identifier", identifier);

    if (shouldLock) return { isLocked: true, remainingMinutes: LOCKOUT_DURATION_MINUTES };
    return { isLocked: false, attemptsLeft: MAX_ATTEMPTS - newCount };
  }

  if (!isSuccess) {
    await supabase.from("login_attempts").insert({ identifier, attempt_count: 1, last_attempt_at: now.toISOString() });
    return { isLocked: false, attemptsLeft: MAX_ATTEMPTS - 1 };
  }

  return { isLocked: false };
}

function parseUserAgent(ua: string) {
  let device = "Desktop";
  let browser = "Unknown";
  let os = "Unknown";

  if (/mobile/i.test(ua)) device = "Mobile";
  else if (/tablet|ipad/i.test(ua)) device = "Tablet";

  if (/chrome/i.test(ua) && !/edge|opr/i.test(ua)) browser = "Chrome";
  else if (/firefox/i.test(ua)) browser = "Firefox";
  else if (/safari/i.test(ua) && !/chrome/i.test(ua)) browser = "Safari";
  else if (/edge/i.test(ua)) browser = "Edge";
  else if (/opr|opera/i.test(ua)) browser = "Opera";

  if (/windows/i.test(ua)) os = "Windows";
  else if (/mac os/i.test(ua)) os = "macOS";
  else if (/linux/i.test(ua)) os = "Linux";
  else if (/android/i.test(ua)) os = "Android";
  else if (/iphone|ipad/i.test(ua)) os = "iOS";

  return { device, browser, os };
}

async function getIpLocation(ip: string): Promise<string> {
  if (!ip || ip === "unknown") return "Unknown";
  try {
    const res = await fetch(`http://ip-api.com/json/${ip}?fields=city,regionName,country`);
    if (res.ok) {
      const data = await res.json();
      return [data.city, data.regionName, data.country].filter(Boolean).join(", ") || "Unknown";
    }
  } catch (e) {
    console.error("IP location lookup failed:", e);
  }
  return "Unknown";
}

async function logLoginAndSendAlert(
  supabase: any,
  userId: string,
  profileId: string | null,
  email: string,
  fullName: string,
  ip: string,
  userAgent: string,
) {
  const { device, browser, os } = parseUserAgent(userAgent);
  const location = await getIpLocation(ip);

  // Check for new device/IP
  let isNewDevice = false;
  let isNewIp = false;
  let isFirstToday = false;

  if (profileId) {
    const { data: prevLogs } = await supabase
      .from("login_logs")
      .select("ip_address, device, browser, os, login_time")
      .eq("profile_id", profileId)
      .order("login_time", { ascending: false })
      .limit(50);

    if (prevLogs && prevLogs.length > 0) {
      const deviceSignature = `${device}-${browser}-${os}`;
      const existingDevices = prevLogs.map((l: any) => `${l.device}-${l.browser}-${l.os}`);
      isNewDevice = !existingDevices.includes(deviceSignature);

      const existingIps = prevLogs.map((l: any) => l.ip_address);
      isNewIp = !existingIps.includes(ip);

      const today = new Date().toISOString().split("T")[0];
      const todayLogins = prevLogs.filter((l: any) => l.login_time?.startsWith(today));
      isFirstToday = todayLogins.length === 0;
    } else {
      isNewDevice = true;
      isNewIp = true;
      isFirstToday = true;
    }
  }

  // Insert login log
  const { error: logError } = await supabase.from("login_logs").insert({
    user_id: userId,
    profile_id: profileId,
    ip_address: ip,
    device,
    browser,
    os,
    location,
    is_new_device: isNewDevice,
    is_new_ip: isNewIp,
    is_first_today: isFirstToday,
  });

  if (logError) {
    console.error("Failed to insert login log:", logError);
  } else {
    console.log("Login log inserted successfully for:", email);
  }

  // Send email alert on every login
  try {
    const brevoApiKey = Deno.env.get("BREVO_API_KEY");
    if (!brevoApiKey) {
      console.warn("BREVO_API_KEY not set, skipping login alert email");
      return;
    }

    const loginTime = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
    const flags: string[] = [];
    if (isNewDevice) flags.push("⚠️ New Device Detected");
    if (isNewIp) flags.push("⚠️ New IP Address Detected");

    const emailRes = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": brevoApiKey,
      },
      body: JSON.stringify({
        sender: { name: "NCTC Security", email: "noreply@nctc.in.net" },
        to: [{ email, name: fullName }],
        subject: flags.length > 0 ? `🔒 NCTC Security Alert: ${flags[0]}` : "🔒 NCTC Login Activity",
        htmlContent: `
          <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;">
            <div style="background:#1e3a5f;color:white;padding:20px;border-radius:10px 10px 0 0;text-align:center;">
              <h2>🔒 Login Activity Alert</h2>
              <p>National Computer Training Centre</p>
            </div>
            <div style="background:#f9fafb;padding:20px;border:1px solid #e5e7eb;">
              <p>Hi <strong>${fullName}</strong>,</p>
              <p>A login was detected on your NCTC account:</p>
              ${flags.length > 0 ? `<div style="background:#fef3c7;border:1px solid #f59e0b;padding:10px;border-radius:8px;margin:10px 0;">${flags.map(f => `<p style="margin:4px 0;font-weight:bold;color:#92400e;">${f}</p>`).join("")}</div>` : ""}
              <table style="width:100%;border-collapse:collapse;margin:15px 0;">
                <tr><td style="padding:8px;border-bottom:1px solid #e5e7eb;color:#6b7280;">Time</td><td style="padding:8px;border-bottom:1px solid #e5e7eb;font-weight:bold;">${loginTime}</td></tr>
                <tr><td style="padding:8px;border-bottom:1px solid #e5e7eb;color:#6b7280;">IP Address</td><td style="padding:8px;border-bottom:1px solid #e5e7eb;font-weight:bold;">${ip}</td></tr>
                <tr><td style="padding:8px;border-bottom:1px solid #e5e7eb;color:#6b7280;">Device</td><td style="padding:8px;border-bottom:1px solid #e5e7eb;font-weight:bold;">${device}</td></tr>
                <tr><td style="padding:8px;border-bottom:1px solid #e5e7eb;color:#6b7280;">Browser</td><td style="padding:8px;border-bottom:1px solid #e5e7eb;font-weight:bold;">${browser}</td></tr>
                <tr><td style="padding:8px;border-bottom:1px solid #e5e7eb;color:#6b7280;">OS</td><td style="padding:8px;border-bottom:1px solid #e5e7eb;font-weight:bold;">${os}</td></tr>
                <tr><td style="padding:8px;border-bottom:1px solid #e5e7eb;color:#6b7280;">Location</td><td style="padding:8px;border-bottom:1px solid #e5e7eb;font-weight:bold;">${location}</td></tr>
              </table>
              <p style="color:#dc2626;font-weight:bold;">⚠️ If this wasn't you, secure your account immediately by changing your password.</p>
            </div>
            <div style="background:#f3f4f6;padding:15px;border-radius:0 0 10px 10px;text-align:center;font-size:12px;color:#6b7280;">
              <p>© ${new Date().getFullYear()} NCTC - National Computer Training Centre, Malda</p>
            </div>
          </div>
        `,
      }),
    });

    if (emailRes.ok) {
      console.log("Login alert email sent successfully to:", email);
    } else {
      const errText = await emailRes.text();
      console.error("Failed to send login alert email:", emailRes.status, errText);
    }
  } catch (emailError) {
    console.error("Email sending error:", emailError);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Get client IP from headers
    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
                     req.headers.get("x-real-ip") ||
                     "unknown";
    const userAgent = req.headers.get("user-agent") || "unknown";

    const { userId, password, recaptchaToken }: LoginRequest = await req.json();

    if (!userId || !password) {
      return new Response(
        JSON.stringify({ error: "User ID and password are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (recaptchaToken) {
      const isValidCaptcha = await verifyRecaptcha(recaptchaToken);
      if (!isValidCaptcha) {
        return new Response(
          JSON.stringify({ error: "reCAPTCHA verification failed. Please try again." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Check lockout
    const { data: currentAttempt } = await supabase
      .from("login_attempts")
      .select("*")
      .eq("identifier", userId.toLowerCase())
      .maybeSingle();

    if (currentAttempt?.locked_until && new Date(currentAttempt.locked_until) > new Date()) {
      const remainingMinutes = Math.ceil(
        (new Date(currentAttempt.locked_until).getTime() - new Date().getTime()) / (1000 * 60)
      );
      return new Response(
        JSON.stringify({ error: `Account locked. Try again in ${remainingMinutes} minute${remainingMinutes > 1 ? "s" : ""}.` }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let email: string | null = null;
    let role: string = "student";
    let passwordToUse = password;
    let profileId: string | null = null;
    let fullName = "User";

    // Check if admin login
    if (userId === ADMIN_ID) {
      if (password !== ADMIN_PASSWORD) {
        const result = await checkAndUpdateLoginAttempts(supabase, userId.toLowerCase(), false);
        const errorMsg = result.isLocked
          ? `Account locked. Try again in ${result.remainingMinutes} minute${result.remainingMinutes! > 1 ? "s" : ""}.`
          : `Invalid admin credentials. ${result.attemptsLeft} attempt${result.attemptsLeft! > 1 ? "s" : ""} remaining.`;
        return new Response(
          JSON.stringify({ error: errorMsg }),
          { status: result.isLocked ? 429 : 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { data: existingUsers } = await supabase.auth.admin.listUsers();
      const existingAuthUser = existingUsers?.users?.find((u: any) => u.email === ADMIN_EMAIL);

      if (existingAuthUser) {
        await supabase.auth.admin.updateUserById(existingAuthUser.id, { password: ADMIN_PASSWORD });
        const { data: existingProfile } = await supabase.from("profiles").select("id, full_name").eq("user_id", existingAuthUser.id).maybeSingle();
        if (!existingProfile) {
          const { data: newProfile } = await supabase.from("profiles").insert({ user_id: existingAuthUser.id, username: ADMIN_ID, full_name: "Super Admin", email: ADMIN_EMAIL }).select("id").single();
          await supabase.from("user_roles").insert({ user_id: existingAuthUser.id, role: "admin" });
          profileId = newProfile?.id || null;
          fullName = "Super Admin";
        } else {
          profileId = existingProfile.id;
          fullName = existingProfile.full_name || "Super Admin";
        }
        email = ADMIN_EMAIL;
      } else {
        const { data: authData, error: authError } = await supabase.auth.admin.createUser({
          email: ADMIN_EMAIL, password: ADMIN_PASSWORD, email_confirm: true,
          user_metadata: { full_name: "Super Admin" },
        });
        if (authError) {
          return new Response(JSON.stringify({ error: "Failed to setup admin account" }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        const { data: newProfile } = await supabase.from("profiles").insert({ user_id: authData.user.id, username: ADMIN_ID, full_name: "Super Admin", email: ADMIN_EMAIL }).select("id").single();
        await supabase.from("user_roles").insert({ user_id: authData.user.id, role: "admin" });
        profileId = newProfile?.id || null;
        fullName = "Super Admin";
        email = ADMIN_EMAIL;
      }

      role = "admin";
      passwordToUse = ADMIN_PASSWORD;
    } else {
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id, user_id, email, roll_number, full_name")
        .or(`roll_number.eq.${userId},username.eq.${userId}`)
        .maybeSingle();

      if (profileError || !profile) {
        return new Response(
          JSON.stringify({ error: "User not found. Please check your Roll Number." }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      email = profile.email;
      profileId = profile.id;
      fullName = profile.full_name || "User";

      const { data: userRole } = await supabase.from("user_roles").select("role").eq("user_id", profile.user_id).maybeSingle();
      if (userRole) role = userRole.role;
    }

    if (!email) {
      return new Response(JSON.stringify({ error: "User email not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const authClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: signInData, error: signInError } = await authClient.auth.signInWithPassword({
      email, password: passwordToUse,
    });

    if (signInError) {
      const result = await checkAndUpdateLoginAttempts(supabase, userId.toLowerCase(), false);
      const errorMsg = result.isLocked
        ? `Account locked. Try again in ${result.remainingMinutes} minute${result.remainingMinutes! > 1 ? "s" : ""}.`
        : `Invalid password. ${result.attemptsLeft} attempt${result.attemptsLeft! > 1 ? "s" : ""} remaining.`;
      return new Response(
        JSON.stringify({ error: errorMsg }),
        { status: result.isLocked ? 429 : 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Reset attempts on successful login
    await checkAndUpdateLoginAttempts(supabase, userId.toLowerCase(), true);

    // Log login and send alert email (non-blocking)
    const authUserId = signInData.user?.id || "";
    logLoginAndSendAlert(supabase, authUserId, profileId, email, fullName, clientIp, userAgent)
      .catch((err) => console.error("Login logging/alert error:", err));

    return new Response(
      JSON.stringify({
        success: true,
        session: signInData.session,
        user: signInData.user,
        role,
        redirectTo: role === "admin" ? "/admin" : role === "co_admin" ? "/coadmin" : role === "teacher" ? "/teacher" : "/student",
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Login error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
