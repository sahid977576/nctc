import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data: settingsData } = await supabase
      .from("payment_settings")
      .select("setting_value")
      .eq("setting_key", "payment_mode")
      .single();

    const isLiveMode = settingsData?.setting_value === "live";

    const appId = isLiveMode
      ? Deno.env.get("CASHFREE_PROD_APP_ID")
      : Deno.env.get("CASHFREE_TEST_APP_ID");
    const secretKey = isLiveMode
      ? Deno.env.get("CASHFREE_PROD_SECRET_KEY")
      : Deno.env.get("CASHFREE_TEST_SECRET_KEY");

    if (!appId || !secretKey) {
      throw new Error("Cashfree credentials not configured");
    }

    const { orderId, enrollmentId } = await req.json();

    const baseUrl = isLiveMode
      ? "https://api.cashfree.com"
      : "https://sandbox.cashfree.com";

    // Verify order status with Cashfree
    const verifyResponse = await fetch(`${baseUrl}/pg/orders/${orderId}`, {
      method: "GET",
      headers: {
        "x-client-id": appId,
        "x-client-secret": secretKey,
        "x-api-version": "2023-08-01",
      },
    });

    if (!verifyResponse.ok) {
      throw new Error("Failed to verify order with Cashfree");
    }

    const orderData = await verifyResponse.json();
    const isPaid = orderData.order_status === "PAID";

    if (!isPaid) {
      await supabase
        .from("payments")
        .update({ status: "failed" })
        .eq("enrollment_id", enrollmentId);

      return new Response(
        JSON.stringify({ success: false, error: "Payment not completed", status: orderData.order_status }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Get payment details
    const paymentsResponse = await fetch(`${baseUrl}/pg/orders/${orderId}/payments`, {
      method: "GET",
      headers: {
        "x-client-id": appId,
        "x-client-secret": secretKey,
        "x-api-version": "2023-08-01",
      },
    });

    let cashfreePaymentId = null;
    if (paymentsResponse.ok) {
      const paymentsData = await paymentsResponse.json();
      if (paymentsData.length > 0) {
        cashfreePaymentId = String(paymentsData[0].cf_payment_id);
      }
    }

    // Update payment as successful
    await supabase
      .from("payments")
      .update({
        status: "success",
        cashfree_payment_id: cashfreePaymentId,
        payment_date: new Date().toISOString(),
      })
      .eq("enrollment_id", enrollmentId);

    // Update enrollment status to active
    await supabase
      .from("enrollments")
      .update({ status: "active" })
      .eq("id", enrollmentId);

    // Get enrollment details for email notification
    const { data: enrollment } = await supabase
      .from("enrollments")
      .select(`
        *,
        student:profiles!enrollments_student_id_fkey(full_name, email, roll_number),
        course:courses!enrollments_course_id_fkey(title, price, offer_price)
      `)
      .eq("id", enrollmentId)
      .single();

    const { data: payment } = await supabase
      .from("payments")
      .select("amount")
      .eq("enrollment_id", enrollmentId)
      .single();

    // Send enrollment confirmation email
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
      } catch (emailError) {
        console.error("Failed to send enrollment email:", emailError);
      }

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
});
