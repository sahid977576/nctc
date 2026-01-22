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

    // Get push subscriptions for the parent comment author
    const { data: subscriptions } = await supabase
      .from("push_subscriptions")
      .select("*")
      .eq("user_id", parentComment.user_id);

    if (!subscriptions || subscriptions.length === 0) {
      return new Response(
        JSON.stringify({ message: "No push subscriptions found" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Send push notifications
    const notificationPayload = {
      title: "New Reply to Your Comment",
      body: `${replyAuthor?.full_name || "Someone"} replied to your comment on "${lesson?.title || "a lesson"}"`,
      icon: "/favicon.ico",
      data: { url: `/student/lessons/${lessonId}` },
    };

    const results = await Promise.all(
      subscriptions.map(async (sub) => {
        try {
          // Call the existing send-push-notification function
          const { error } = await supabase.functions.invoke("send-push-notification", {
            body: {
              subscription: {
                endpoint: sub.endpoint,
                keys: { p256dh: sub.p256dh, auth: sub.auth },
              },
              payload: notificationPayload,
            },
          });
          return { success: !error };
        } catch (e) {
          console.error("Push notification error:", e);
          return { success: false };
        }
      })
    );

    return new Response(
      JSON.stringify({ message: "Notifications sent", results }),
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
