import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface LoginRequest {
  userId: string;
  password: string;
}

// Admin credentials (hardcoded as per requirements)
const ADMIN_ID = "Sahid293570@";
const ADMIN_PASSWORD = "Sahid9775@";
const ADMIN_EMAIL = "admin@nctc.edu.in";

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

    const { userId, password }: LoginRequest = await req.json();

    if (!userId || !password) {
      return new Response(
        JSON.stringify({ error: "User ID and password are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let email: string | null = null;
    let role: string = "student";
    let passwordToUse = password;

    // Check if this is admin login
    if (userId === ADMIN_ID) {
      if (password !== ADMIN_PASSWORD) {
        return new Response(
          JSON.stringify({ error: "Invalid admin credentials" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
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
      return new Response(
        JSON.stringify({ error: "Invalid password" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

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
