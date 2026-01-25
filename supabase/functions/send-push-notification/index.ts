import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface PushPayload {
  userId?: string;
  userIds?: string[];
  title: string;
  body: string;
  url?: string;
  tag?: string;
  icon?: string;
}

// Send push notification - the browser's push service will handle system notification
async function sendPushNotification(
  endpoint: string,
  payload: string
): Promise<{ success: boolean; statusCode?: number }> {
  try {
    // Send push to the browser's push service endpoint
    // The service worker will receive this and show a system notification
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "TTL": "86400", // 24 hours time-to-live
        "Urgency": "high", // High priority for immediate delivery
      },
      body: payload,
    });

    const statusCode = response.status;
    
    // 201 Created or 200 OK means success
    if (statusCode === 201 || statusCode === 200) {
      console.log(`Push notification sent successfully to endpoint`);
      return { success: true, statusCode };
    }

    // Log detailed error for debugging
    const errorBody = await response.text();
    console.error(`Push failed with status ${statusCode}: ${errorBody}`);
    return { success: false, statusCode };
  } catch (error) {
    console.error("Error sending push notification:", error);
    return { success: false };
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { userId, userIds, title, body, url, tag, icon }: PushPayload = await req.json();

    if ((!userId && !userIds) || !title || !body) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: userId/userIds, title, body" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const targetUserIds = userIds || (userId ? [userId] : []);

    if (targetUserIds.length === 0) {
      return new Response(
        JSON.stringify({ error: "No user IDs provided" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: subscriptions, error: subError } = await supabase
      .from("push_subscriptions")
      .select("*")
      .in("user_id", targetUserIds);

    if (subError) {
      console.error("Error fetching subscriptions:", subError);
      return new Response(
        JSON.stringify({ error: "Failed to fetch subscriptions" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!subscriptions || subscriptions.length === 0) {
      return new Response(
        JSON.stringify({ message: "No push subscriptions found for users", sent: 0 }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Found ${subscriptions.length} subscriptions for ${targetUserIds.length} users`);

    // Payload for the push notification - service worker will display as system notification
    const pushPayload = JSON.stringify({
      title,
      body,
      url: url || "/",
      tag: tag || "nctc-notification",
      icon: icon || "/favicon.ico",
      // These flags tell the service worker to show as system notification with sound
      requireInteraction: true,
      silent: false,
      timestamp: Date.now(),
    });

    let sentCount = 0;
    const failedEndpoints: string[] = [];

    for (const sub of subscriptions) {
      const result = await sendPushNotification(sub.endpoint, pushPayload);

      if (result.success) {
        sentCount++;
      } else {
        // Mark expired/invalid subscriptions for removal (410 Gone, 404 Not Found)
        if (result.statusCode === 410 || result.statusCode === 404) {
          failedEndpoints.push(sub.endpoint);
          console.log(`Marking subscription for removal (expired/invalid)`);
        }
      }
    }

    // Remove invalid subscriptions from database
    if (failedEndpoints.length > 0) {
      console.log(`Removing ${failedEndpoints.length} invalid subscriptions`);
      await supabase
        .from("push_subscriptions")
        .delete()
        .in("endpoint", failedEndpoints);
    }

    return new Response(
      JSON.stringify({
        message: "Push notifications processed",
        sent: sentCount,
        failed: subscriptions.length - sentCount,
        totalUsers: targetUserIds.length,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("Error in send-push-notification:", error);
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
