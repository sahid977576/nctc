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
    const supabaseAnonKey = Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
    
    const adminClient = createClient(supabaseUrl, supabaseServiceKey, {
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

    // Check if this is admin login
    if (userId === ADMIN_ID) {
      if (password !== ADMIN_PASSWORD) {
        return new Response(
          JSON.stringify({ error: "Invalid admin credentials" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Check if admin user exists, if not create it
      const { data: existingAdmin } = await adminClient
        .from("profiles")
        .select("user_id, email")
        .eq("username", ADMIN_ID)
        .maybeSingle();

      if (existingAdmin) {
        email = existingAdmin.email;
      } else {
        // Create admin user
        const { data: authData, error: authError } = await adminClient.auth.admin.createUser({
          email: ADMIN_EMAIL,
          password: ADMIN_PASSWORD,
          email_confirm: true,
          user_metadata: { full_name: "Super Admin" },
        });

        if (authError) {
          // If user already exists, try to get their email
          if (authError.message.includes("already")) {
            const { data: users } = await adminClient.auth.admin.listUsers();
            const adminUser = users?.users?.find(u => u.email === ADMIN_EMAIL);
            if (adminUser) {
              email = ADMIN_EMAIL;
            }
          } else {
            console.error("Admin creation error:", authError);
            return new Response(
              JSON.stringify({ error: "Failed to setup admin account" }),
              { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
        } else {
          // Create admin profile
          const { data: profileData } = await adminClient.from("profiles").insert({
            user_id: authData.user.id,
            username: ADMIN_ID,
            full_name: "Super Admin",
            email: ADMIN_EMAIL,
          }).select("id").single();

          // Assign admin role
          if (profileData) {
            await adminClient.from("user_roles").insert({
              user_id: authData.user.id,
              role: "admin",
            });
          }

          email = ADMIN_EMAIL;
        }
      }

      role = "admin";
    } else {
      // Student login - look up by roll number
      const { data: profile, error: profileError } = await adminClient
        .from("profiles")
        .select("user_id, email, roll_number")
        .eq("roll_number", userId)
        .maybeSingle();

      if (profileError || !profile) {
        return new Response(
          JSON.stringify({ error: "User not found. Please check your Roll Number." }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      email = profile.email;

      // Check user role
      const { data: userRole } = await adminClient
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

    // Sign in with email and password using anon client
    const anonClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const { data: signInData, error: signInError } = await anonClient.auth.signInWithPassword({
      email,
      password,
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
