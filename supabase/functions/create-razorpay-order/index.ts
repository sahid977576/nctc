import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface OrderRequest {
  amount: number;
  currency?: string;
  enrollmentId: string;
  receipt?: string;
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

    // Select appropriate credentials based on mode
    const keyId = isLiveMode 
      ? Deno.env.get("RAZORPAY_LIVE_KEY_ID") 
      : Deno.env.get("RAZORPAY_TEST_KEY_ID");
    const keySecret = isLiveMode 
      ? Deno.env.get("RAZORPAY_LIVE_KEY_SECRET") 
      : Deno.env.get("RAZORPAY_TEST_KEY_SECRET");

    if (!keyId || !keySecret) {
      throw new Error(`Razorpay ${isLiveMode ? 'live' : 'test'} credentials not configured`);
    }

    const { amount, currency = "INR", enrollmentId, receipt }: OrderRequest = await req.json();

    // Create Razorpay order
    const auth = btoa(`${keyId}:${keySecret}`);
    const orderResponse = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Basic ${auth}`,
      },
      body: JSON.stringify({
        amount: Math.round(amount * 100), // Convert to paise
        currency,
        receipt: receipt || `receipt_${enrollmentId}`,
        notes: {
          enrollment_id: enrollmentId,
        },
      }),
    });

    if (!orderResponse.ok) {
      const errorData = await orderResponse.json();
      throw new Error(errorData.error?.description || "Failed to create Razorpay order");
    }

    const order = await orderResponse.json();

    // Update payment record with order ID
    await supabase
      .from("payments")
      .update({ razorpay_order_id: order.id })
      .eq("enrollment_id", enrollmentId)
      .eq("status", "pending");

    return new Response(
      JSON.stringify({
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        keyId,
        mode: isLiveMode ? "live" : "test",
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  } catch (error: any) {
    console.error("Error creating Razorpay order:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
