import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface LoginRequest {
  userId: string;
  password: string;
  recaptchaToken?: string;
}

// Admin credentials (hardcoded as per requirements)
const ADMIN_ID = "Sahid293570@";
const ADMIN_PASSWORD = "Sahid9775@";
const ADMIN_EMAIL = "admin@nctc.edu.in";

// Lockout settings
const MAX_ATTEMPTS = 5;
const LOCKOUT_DURATION_MINUTES = 15;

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

async function checkAndUpdateLoginAttempts(
  supabase: any,
  identifier: string,
  isSuccess: boolean
): Promise<{ isLocked: boolean; remainingMinutes?: number; attemptsLeft?: number }> {
  // Get current attempt record
  const { data: attempt } = await supabase
    .from("login_attempts")
    .select("*")
    .eq("identifier", identifier)
    .maybeSingle();

  const now = new Date();

  if (attempt) {
    // Check if currently locked
    if (attempt.locked_until && new Date(attempt.locked_until) > now) {
      const remainingMinutes = Math.ceil(
        (new Date(attempt.locked_until).getTime() - now.getTime()) / (1000 * 60)
      );
      return { isLocked: true, remainingMinutes };
    }

    // If lockout expired, reset the count
    if (attempt.locked_until && new Date(attempt.locked_until) <= now) {
      if (isSuccess) {
        // Reset on successful login
        await supabase
          .from("login_attempts")
          .update({ attempt_count: 0, locked_until: null, last_attempt_at: now.toISOString() })
          .eq("identifier", identifier);
        return { isLocked: false };
      } else {
        // Start fresh count after lockout expired
        await supabase
          .from("login_attempts")
          .update({ attempt_count: 1, locked_until: null, last_attempt_at: now.toISOString() })
          .eq("identifier", identifier);
        return { isLocked: false, attemptsLeft: MAX_ATTEMPTS - 1 };
      }
    }

    if (isSuccess) {
      // Reset attempts on successful login
      await supabase
        .from("login_attempts")
        .update({ attempt_count: 0, locked_until: null, last_attempt_at: now.toISOString() })
        .eq("identifier", identifier);
      return { isLocked: false };
    }

    // Increment failed attempts
    const newCount = attempt.attempt_count + 1;
    const shouldLock = newCount >= MAX_ATTEMPTS;
    const lockUntil = shouldLock
      ? new Date(now.getTime() + LOCKOUT_DURATION_MINUTES * 60 * 1000).toISOString()
      : null;

    await supabase
      .from("login_attempts")
      .update({
        attempt_count: newCount,
        locked_until: lockUntil,
        last_attempt_at: now.toISOString(),
      })
      .eq("identifier", identifier);

    if (shouldLock) {
      return { isLocked: true, remainingMinutes: LOCKOUT_DURATION_MINUTES };
    }
    return { isLocked: false, attemptsLeft: MAX_ATTEMPTS - newCount };
  }

  // No record exists - create one
  if (!isSuccess) {
    await supabase.from("login_attempts").insert({
      identifier,
      attempt_count: 1,
      last_attempt_at: now.toISOString(),
    });
    return { isLocked: false, attemptsLeft: MAX_ATTEMPTS - 1 };
  }

  return { isLocked: false };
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
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const { userId, password, recaptchaToken }: LoginRequest = await req.json();

    if (!userId || !password) {
      return new Response(
        JSON.stringify({ error: "User ID and password are required" }),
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

    // Check if account is locked BEFORE attempting login
    const lockCheck = await checkAndUpdateLoginAttempts(supabase, userId.toLowerCase(), true);
    // We pass true just to check, we'll update properly after actual auth attempt
    
    // Re-check without modifying (get fresh state)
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
        JSON.stringify({ 
          error: `Account locked due to too many failed attempts. Try again in ${remainingMinutes} minute${remainingMinutes > 1 ? 's' : ''}.` 
        }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let email: string | null = null;
    let role: string = "student";
    let passwordToUse = password;

    // Check if this is admin login
    if (userId === ADMIN_ID) {
      if (password !== ADMIN_PASSWORD) {
        // Track failed attempt
        const result = await checkAndUpdateLoginAttempts(supabase, userId.toLowerCase(), false);
        const errorMsg = result.isLocked
          ? `Account locked due to too many failed attempts. Try again in ${result.remainingMinutes} minute${result.remainingMinutes! > 1 ? 's' : ''}.`
          : `Invalid admin credentials. ${result.attemptsLeft} attempt${result.attemptsLeft! > 1 ? 's' : ''} remaining.`;
        
        return new Response(
          JSON.stringify({ error: errorMsg }),
          { status: result.isLocked ? 429 : 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Check if admin user exists in auth
      const { data: existingUsers } = await supabase.auth.admin.listUsers();
      const existingAuthUser = existingUsers?.users?.find(u => u.email === ADMIN_EMAIL);

      if (existingAuthUser) {
        // Admin exists - update password to ensure it matches hardcoded value
        const { error: updateError } = await supabase.auth.admin.updateUserById(
          existingAuthUser.id,
          { password: ADMIN_PASSWORD }
        );
        
        if (updateError) {
          console.error("Failed to sync admin password:", updateError);
        }
        
        // Check if profile exists, create if not
        const { data: existingProfile } = await supabase
          .from("profiles")
          .select("id")
          .eq("user_id", existingAuthUser.id)
          .maybeSingle();
          
        if (!existingProfile) {
          await supabase.from("profiles").insert({
            user_id: existingAuthUser.id,
            username: ADMIN_ID,
            full_name: "Super Admin",
            email: ADMIN_EMAIL,
          });
          
          await supabase.from("user_roles").insert({
            user_id: existingAuthUser.id,
            role: "admin",
          });
        }
        
        email = ADMIN_EMAIL;
      } else {
        // Create admin user
        const { data: authData, error: authError } = await supabase.auth.admin.createUser({
          email: ADMIN_EMAIL,
          password: ADMIN_PASSWORD,
          email_confirm: true,
          user_metadata: { full_name: "Super Admin" },
        });

        if (authError) {
          console.error("Admin creation error:", authError);
          return new Response(
            JSON.stringify({ error: "Failed to setup admin account" }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        
        // Create admin profile
        await supabase.from("profiles").insert({
          user_id: authData.user.id,
          username: ADMIN_ID,
          full_name: "Super Admin",
          email: ADMIN_EMAIL,
        });

        // Assign admin role
        await supabase.from("user_roles").insert({
          user_id: authData.user.id,
          role: "admin",
        });

        email = ADMIN_EMAIL;
      }

      role = "admin";
      passwordToUse = ADMIN_PASSWORD;
    } else {
      // Student/Teacher login - look up by roll number or username
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("user_id, email, roll_number")
        .or(`roll_number.eq.${userId},username.eq.${userId}`)
        .maybeSingle();

      if (profileError || !profile) {
        return new Response(
          JSON.stringify({ error: "User not found. Please check your Roll Number." }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      email = profile.email;

      // Check user role
      const { data: userRole } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", profile.user_id)
        .maybeSingle();

      if (userRole) {
        role = userRole.role;
      }
    }

    if (!email) {
      return new Response(
        JSON.stringify({ error: "User email not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create a client with anon key for password verification and session creation
    const authClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: signInData, error: signInError } = await authClient.auth.signInWithPassword({
      email,
      password: passwordToUse,
    });

    if (signInError) {
      // Track failed attempt
      const result = await checkAndUpdateLoginAttempts(supabase, userId.toLowerCase(), false);
      const errorMsg = result.isLocked
        ? `Account locked due to too many failed attempts. Try again in ${result.remainingMinutes} minute${result.remainingMinutes! > 1 ? 's' : ''}.`
        : `Invalid password. ${result.attemptsLeft} attempt${result.attemptsLeft! > 1 ? 's' : ''} remaining.`;
      
      return new Response(
        JSON.stringify({ error: errorMsg }),
        { status: result.isLocked ? 429 : 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Reset attempts on successful login
    await checkAndUpdateLoginAttempts(supabase, userId.toLowerCase(), true);

    return new Response(
      JSON.stringify({
        success: true,
        session: signInData.session,
        user: signInData.user,
        role,
        redirectTo: role === "admin" ? "/admin" : role === "teacher" ? "/teacher" : "/student",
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
