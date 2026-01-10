import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface RegisterRequest {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  courseId: string;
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

    const { email, password, fullName, phone, courseId }: RegisterRequest = await req.json();

    if (!email || !password || !fullName || !phone || !courseId) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 1. Create auth user
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });

    if (authError) {
      return new Response(
        JSON.stringify({ error: authError.message }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const userId = authData.user.id;

    // 2. Generate roll number using database function
    const { data: rollData, error: rollError } = await supabase.rpc("generate_roll_number");
    
    if (rollError) {
      console.error("Roll number generation error:", rollError);
      // Clean up user if roll number fails
      await supabase.auth.admin.deleteUser(userId);
      return new Response(
        JSON.stringify({ error: "Failed to generate roll number" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const rollNumber = rollData;

    // 3. Create profile and get the profile id
    const { data: profileData, error: profileError } = await supabase.from("profiles").insert({
      user_id: userId,
      username: rollNumber,
      full_name: fullName,
      email,
      phone,
      roll_number: rollNumber,
    }).select("id").single();

    if (profileError || !profileData) {
      console.error("Profile creation error:", profileError);
      await supabase.auth.admin.deleteUser(userId);
      return new Response(
        JSON.stringify({ error: "Failed to create profile" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const profileId = profileData.id;

    // 4. Assign student role
    const { error: roleError } = await supabase.from("user_roles").insert({
      user_id: userId,
      role: "student",
    });

    if (roleError) {
      console.error("Role assignment error:", roleError);
    }

    // 5. Create enrollment using profile id (not auth user id)
    const { data: courseData } = await supabase
      .from("courses")
      .select("id")
      .eq("id", courseId)
      .maybeSingle();

    if (courseData) {
      const { error: enrollError } = await supabase.from("enrollments").insert({
        student_id: profileId,
        course_id: courseId,
        status: "pending_payment",
      });

      if (enrollError) {
        console.error("Enrollment error:", enrollError);
      }
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        rollNumber,
        message: `Registration successful! Your Roll Number is ${rollNumber}` 
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Registration error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
