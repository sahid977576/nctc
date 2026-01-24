import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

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
        tag: "comment-reply",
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { commentId, parentCommentId, lessonId, replyAuthorId } = await req.json();

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get the reply author's name
    const { data: replyAuthor } = await supabase
      .from("profiles")
      .select("full_name, user_id")
      .eq("user_id", replyAuthorId)
      .single();

    // Get the parent comment author
    const { data: parentComment } = await supabase
      .from("lesson_comments")
      .select("user_id")
      .eq("id", parentCommentId)
      .single();

    if (!parentComment) {
      return new Response(
        JSON.stringify({ message: "Parent comment not found" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Don't notify if replying to own comment
    if (parentComment.user_id === replyAuthorId) {
      return new Response(
        JSON.stringify({ message: "Self-reply, no notification needed" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get the lesson title
    const { data: lesson } = await supabase
      .from("lessons")
      .select("title")
      .eq("id", lessonId)
      .single();

    // Get the parent comment author's profile ID
    const { data: parentAuthorProfile } = await supabase
      .from("profiles")
      .select("id")
      .eq("user_id", parentComment.user_id)
      .single();

    // Send push notification directly to the parent comment author
    if (parentAuthorProfile) {
      await sendPushNotification(
        supabaseUrl,
        supabaseKey,
        parentAuthorProfile.id,
        "💬 New Reply to Your Comment",
        `${replyAuthor?.full_name || "Someone"} replied to your comment on "${lesson?.title || "a lesson"}"`,
        `/student/lessons/${lessonId}`
      );
    }

    return new Response(
      JSON.stringify({ message: "Notification sent successfully" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
