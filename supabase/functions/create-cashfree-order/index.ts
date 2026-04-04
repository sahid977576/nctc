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
      throw new Error(`Cashfree ${isLiveMode ? "production" : "test"} credentials not configured`);
    }

    const { amount, enrollmentId, customerName, customerEmail, customerPhone } = await req.json();

    const orderId = `order_${enrollmentId}_${Date.now()}`;

    const baseUrl = isLiveMode
      ? "https://api.cashfree.com"
      : "https://sandbox.cashfree.com";

    const orderResponse = await fetch(`${baseUrl}/pg/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-client-id": appId,
        "x-client-secret": secretKey,
        "x-api-version": "2023-08-01",
      },
      body: JSON.stringify({
        order_id: orderId,
        order_amount: amount,
        order_currency: "INR",
        customer_details: {
          customer_id: enrollmentId,
          customer_name: customerName || "Student",
          customer_email: customerEmail || "student@nctc.in.net",
          customer_phone: customerPhone || "9999999999",
        },
        order_meta: {
          notify_url: `${supabaseUrl}/functions/v1/verify-cashfree-payment`,
        },
      }),
    });

    if (!orderResponse.ok) {
      const errorData = await orderResponse.json();
      console.error("Cashfree order error:", errorData);
      throw new Error(errorData.message || "Failed to create Cashfree order");
    }

    const order = await orderResponse.json();

    // Update payment record with order ID
    await supabase
      .from("payments")
      .update({ cashfree_order_id: orderId })
      .eq("enrollment_id", enrollmentId)
      .eq("status", "pending");

    return new Response(
      JSON.stringify({
        orderId: orderId,
        paymentSessionId: order.payment_session_id,
        mode: isLiveMode ? "production" : "sandbox",
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  } catch (error: any) {
    console.error("Error creating Cashfree order:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
});
