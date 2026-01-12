import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { createHmac } from "node:crypto";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface VerifyRequest {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  enrollment_id: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get payment mode from settings
    const { data: settingsData } = await supabase
      .from("payment_settings")
      .select("setting_value")
      .eq("setting_key", "payment_mode")
      .single();

    const isLiveMode = settingsData?.setting_value === "live";
    const keySecret = isLiveMode 
      ? Deno.env.get("RAZORPAY_LIVE_KEY_SECRET") 
      : Deno.env.get("RAZORPAY_TEST_KEY_SECRET");

    if (!keySecret) {
      throw new Error("Razorpay secret not configured");
    }

    const { 
      razorpay_order_id, 
      razorpay_payment_id, 
      razorpay_signature,
      enrollment_id 
    }: VerifyRequest = await req.json();

    // Verify signature
    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSignature = createHmac("sha256", keySecret)
      .update(body)
      .digest("hex");

    const isValid = expectedSignature === razorpay_signature;

    if (!isValid) {
      // Update payment as failed
      await supabase
        .from("payments")
        .update({ status: "failed" })
        .eq("enrollment_id", enrollment_id);

      return new Response(
        JSON.stringify({ success: false, error: "Invalid payment signature" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Update payment as successful
    await supabase
      .from("payments")
      .update({ 
        status: "success",
        razorpay_payment_id,
        payment_date: new Date().toISOString()
      })
      .eq("enrollment_id", enrollment_id);

    // Update enrollment status to active
    await supabase
      .from("enrollments")
      .update({ status: "active" })
      .eq("id", enrollment_id);

    // Get enrollment details for email notification
    const { data: enrollment } = await supabase
      .from("enrollments")
      .select(`
        *,
        student:profiles!enrollments_student_id_fkey(full_name, email, roll_number),
        course:courses!enrollments_course_id_fkey(title, price, offer_price)
      `)
      .eq("id", enrollment_id)
      .single();

    // Get payment amount
    const { data: payment } = await supabase
      .from("payments")
      .select("amount")
      .eq("enrollment_id", enrollment_id)
      .single();

    // Send enrollment confirmation email to student
    if (enrollment?.student?.email) {
      try {
        await fetch(`${supabaseUrl}/functions/v1/send-enrollment-email`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${supabaseServiceKey}`,
          },
          body: JSON.stringify({
            studentName: enrollment.student.full_name,
            studentEmail: enrollment.student.email,
            courseName: enrollment.course.title,
            enrollmentDate: enrollment.enrollment_date,
          }),
        });
        console.log("Enrollment email sent to student");
      } catch (emailError) {
        console.error("Failed to send enrollment email:", emailError);
      }

      // Send admin notification for enrollment
      try {
        await fetch(`${supabaseUrl}/functions/v1/send-admin-notification`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${supabaseServiceKey}`,
          },
          body: JSON.stringify({
            type: "enrollment",
            studentName: enrollment.student.full_name,
            studentEmail: enrollment.student.email,
            rollNumber: enrollment.student.roll_number,
            courseName: enrollment.course.title,
            amount: payment?.amount || enrollment.course.offer_price || enrollment.course.price,
          }),
        });
        console.log("Admin notification sent for enrollment");
      } catch (notifyError) {
        console.error("Failed to send admin notification:", notifyError);
      }
    }

    return new Response(
      JSON.stringify({ success: true, message: "Payment verified successfully" }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: any) {
    console.error("Error verifying payment:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
