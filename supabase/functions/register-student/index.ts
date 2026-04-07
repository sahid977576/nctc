import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface RegisterRequest {
  email: string;
  password: string;
  full_name?: string;
  fullName?: string;
  phone?: string;
  courseId?: string;
  username?: string;
  role?: 'student' | 'teacher';
  referralCode?: string;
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

    const body: RegisterRequest = await req.json();
    const email = body.email;
    const password = body.password;
    const fullName = body.full_name || body.fullName;
    const phone = body.phone;
    const courseId = body.courseId;
    const username = body.username;
    const role = body.role || 'student';
    const referralCode = body.referralCode;

    if (!email || !password || !fullName) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: email, password, and full_name are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // For student registration, courseId is required
    if (role === 'student' && !courseId) {
      return new Response(
        JSON.stringify({ error: "Course ID is required for student registration" }),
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

    // 2. Generate roll number for students, use username for teachers
    let rollNumber = null;
    let profileUsername = username || email.split('@')[0];
    
    if (role === 'student') {
      const { data: rollData, error: rollError } = await supabase.rpc("generate_roll_number");
      
      if (rollError) {
        console.error("Roll number generation error:", rollError);
        await supabase.auth.admin.deleteUser(userId);
        return new Response(
          JSON.stringify({ error: "Failed to generate roll number" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      rollNumber = rollData;
      profileUsername = rollNumber;
    }

    // 3. Create profile and get the profile id
    const { data: profileData, error: profileError } = await supabase.from("profiles").insert({
      user_id: userId,
      username: profileUsername,
      full_name: fullName,
      email,
      phone: phone || null,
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

    // 4. Handle referral if code provided
    if (referralCode) {
      const { data: referrer } = await supabase
        .from("profiles")
        .select("id")
        .eq("referral_code", referralCode.toUpperCase())
        .maybeSingle();
      
      if (referrer) {
        // Update referred_by
        await supabase.from("profiles").update({ referred_by: referrer.id }).eq("id", profileId);
        
        // Get referrer's role
        const { data: referrerRoles } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", (await supabase.from("profiles").select("user_id").eq("id", referrer.id).single()).data?.user_id || "")
          .maybeSingle();
        
        const referrerRole = referrerRoles?.role || "student";
        
        // Create referral record
        await supabase.from("referrals").insert({
          referrer_id: referrer.id,
          referred_user_id: profileId,
          referrer_role: referrerRole,
          status: "confirmed",
        });
        
        console.log("Referral recorded for code:", referralCode);
      }
    }

    // 5. Assign role
    const { error: roleError } = await supabase.from("user_roles").insert({
      user_id: userId,
      role: role,
    });

    if (roleError) {
      console.error("Role assignment error:", roleError);
    }

    // 5. Create enrollment for students only
    let courseName = "";
    let isFreeEnrollment = false;
    if (role === 'student' && courseId) {
      const { data: courseData } = await supabase
        .from("courses")
        .select("id, title, price, offer_price")
        .eq("id", courseId)
        .maybeSingle();

      if (courseData) {
        courseName = courseData.title;
        
        // Determine effective price - check if course is free
        const effectivePrice = courseData.offer_price !== null ? courseData.offer_price : courseData.price;
        isFreeEnrollment = effectivePrice === 0;
        
        // Set status to 'active' for free courses, 'pending_payment' for paid
        const enrollmentStatus = isFreeEnrollment ? "active" : "pending_payment";
        
        const { error: enrollError } = await supabase.from("enrollments").insert({
          student_id: profileId,
          course_id: courseId,
          status: enrollmentStatus,
        });

        if (enrollError) {
          console.error("Enrollment error:", enrollError);
        } else if (isFreeEnrollment) {
          console.log("Free course enrolled with active status for:", fullName);
        }
      }
    }

    // 6. Send welcome email for students
    if (role === 'student' && rollNumber) {
      try {
        await fetch(`${supabaseUrl}/functions/v1/send-student-welcome-email`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${supabaseServiceKey}`,
          },
          body: JSON.stringify({
            studentName: fullName,
            studentEmail: email,
            rollNumber: rollNumber,
            courseName: courseName,
            isFreeEnrollment: isFreeEnrollment,
          }),
        });
        console.log("Student welcome email sent");
      } catch (emailError) {
        console.error("Failed to send student welcome email:", emailError);
      }
    }

    // 7. Send admin notification for student registration
    if (role === 'student') {
      try {
        await fetch(`${supabaseUrl}/functions/v1/send-admin-notification`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${supabaseServiceKey}`,
          },
          body: JSON.stringify({
            type: "student_registration",
            studentName: fullName,
            studentEmail: email,
            rollNumber: rollNumber,
            courseName: courseName,
            isFreeEnrollment: isFreeEnrollment,
          }),
        });
        console.log("Admin notification sent for student registration");
      } catch (notifyError) {
        console.error("Failed to send admin notification:", notifyError);
      }
    }

    const enrollmentMessage = isFreeEnrollment 
      ? " Your enrollment is now active!"
      : " Please complete payment to activate your course.";

    const responseMessage = role === 'student' 
      ? `Registration successful! Your Roll Number is ${rollNumber}.${enrollmentMessage}`
      : `Teacher account created successfully for ${fullName}`;

    return new Response(
      JSON.stringify({ 
        success: true, 
        rollNumber,
        profileId,
        role,
        isFreeEnrollment,
        message: responseMessage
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
