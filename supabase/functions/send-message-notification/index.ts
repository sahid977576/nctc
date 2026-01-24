import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface MessageNotificationRequest {
  messageId: string;
  senderId: string;
  receiverId: string;
  messagePreview?: string;
}

// Helper function to send push notification
async function sendPushNotification(
  supabaseUrl: string,
  supabaseServiceKey: string,
  userId: string,
  title: string,
  body: string,
  url: string
) {
  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/send-push-notification`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${supabaseServiceKey}`,
      },
      body: JSON.stringify({
        userId,
        title,
        body,
        url,
        tag: "new-message",
      }),
    });
    const result = await response.json();
    console.log(`Push notification result:`, result);
    return result;
  } catch (error) {
    console.error("Error sending push notification:", error);
    return null;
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

    const { messageId, senderId, receiverId, messagePreview }: MessageNotificationRequest = await req.json();

    if (!senderId || !receiverId) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: senderId, receiverId" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get sender's profile
    const { data: senderProfile } = await supabase
      .from("profiles")
      .select("full_name, avatar_url")
      .eq("id", senderId)
      .single();

    const senderName = senderProfile?.full_name || "Someone";

    // Create the notification message
    const truncatedMessage = messagePreview 
      ? (messagePreview.length > 50 ? messagePreview.substring(0, 50) + "..." : messagePreview)
      : "sent you a message";

    // Send push notification to receiver
    const pushResult = await sendPushNotification(
      supabaseUrl,
      supabaseServiceKey,
      receiverId,
      `💬 ${senderName}`,
      truncatedMessage,
      "/student/messages"
    );

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: "Message notification sent",
        pushResult
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("Error in send-message-notification:", error);
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
