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

const encoder = new TextEncoder();

function base64UrlEncode(data: Uint8Array | ArrayBuffer): string {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

function base64UrlDecode(str: string): Uint8Array {
  const padding = '='.repeat((4 - str.length % 4) % 4);
  const base64 = (str + padding).replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function createVapidAuthHeader(
  endpoint: string,
  vapidPublicKey: string,
  vapidPrivateKey: string,
  subject: string
): Promise<string> {
  const endpointUrl = new URL(endpoint);
  const audience = `${endpointUrl.protocol}//${endpointUrl.host}`;
  
  // Create JWT header and payload
  const header = { typ: 'JWT', alg: 'ES256' };
  const payload = {
    aud: audience,
    exp: Math.floor(Date.now() / 1000) + (12 * 60 * 60), // 12 hours
    sub: subject
  };

  const headerB64 = base64UrlEncode(encoder.encode(JSON.stringify(header)));
  const payloadB64 = base64UrlEncode(encoder.encode(JSON.stringify(payload)));
  const unsignedToken = `${headerB64}.${payloadB64}`;

  // VAPID public key is 65 bytes uncompressed (0x04 + 32 bytes x + 32 bytes y)
  const publicKeyBytes = base64UrlDecode(vapidPublicKey);

  // Import the private key for signing
  const keyData = {
    kty: 'EC',
    crv: 'P-256',
    x: base64UrlEncode(publicKeyBytes.subarray(1, 33)),
    y: base64UrlEncode(publicKeyBytes.subarray(33, 65)),
    d: vapidPrivateKey,
  };

  try {
    const privateKey = await crypto.subtle.importKey(
      'jwk',
      keyData,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['sign']
    );

    // Sign the token
    const signatureBuffer = await crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      privateKey,
      encoder.encode(unsignedToken)
    );

    const signatureB64 = base64UrlEncode(signatureBuffer);
    const jwt = `${unsignedToken}.${signatureB64}`;

    return `vapid t=${jwt}, k=${vapidPublicKey}`;
  } catch (err) {
    console.error('Error creating VAPID auth:', err);
    throw err;
  }
}

async function sendPushNotification(
  subscription: { endpoint: string; p256dh: string; auth: string },
  payload: string,
  vapidPublicKey: string,
  vapidPrivateKey: string,
  subject: string
): Promise<{ success: boolean; statusCode?: number; error?: string }> {
  try {
    const authorization = await createVapidAuthHeader(
      subscription.endpoint,
      vapidPublicKey,
      vapidPrivateKey,
      subject
    );

    // Send push notification
    const response = await fetch(subscription.endpoint, {
      method: 'POST',
      headers: {
        'Authorization': authorization,
        'Content-Type': 'application/json',
        'TTL': '86400',
        'Urgency': 'high',
      },
      body: payload,
    });

    const statusCode = response.status;
    
    if (statusCode >= 200 && statusCode < 300) {
      console.log(`Push sent successfully to ${subscription.endpoint.substring(0, 60)}...`);
      return { success: true, statusCode };
    }

    const errorText = await response.text();
    console.error(`Push failed with status ${statusCode}: ${errorText}`);
    return { success: false, statusCode, error: errorText };
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error sending push:', msg);
    return { success: false, error: msg };
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const vapidPublicKey = Deno.env.get("VAPID_PUBLIC_KEY");
    const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY");

    if (!vapidPublicKey || !vapidPrivateKey) {
      console.error("VAPID keys not configured");
      return new Response(
        JSON.stringify({ error: "Push notifications not configured - VAPID keys missing" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const { userId, userIds, title, body, url, tag, icon }: PushPayload = await req.json();

    console.log(`Push request - userId: ${userId}, userIds count: ${userIds?.length || 0}, title: ${title}`);

    if ((!userId && !userIds) || !title || !body) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: userId/userIds, title, body" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const targetUserIds = userIds || (userId ? [userId] : []);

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
      console.log(`No subscriptions found for users: ${targetUserIds.join(', ')}`);
      return new Response(
        JSON.stringify({ message: "No push subscriptions found", sent: 0 }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Found ${subscriptions.length} subscriptions to send to`);

    const pushPayload = JSON.stringify({
      title,
      body,
      url: url || "/",
      tag: tag || "nctc-notification",
      icon: icon || "/favicon.ico",
      requireInteraction: true,
      silent: false,
      timestamp: Date.now(),
    });

    const subject = "mailto:nctcon6@gmail.com";
    let sentCount = 0;
    const failedEndpoints: string[] = [];

    for (const sub of subscriptions) {
      const result = await sendPushNotification(
        { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
        pushPayload,
        vapidPublicKey,
        vapidPrivateKey,
        subject
      );

      if (result.success) {
        sentCount++;
      } else if (result.statusCode === 410 || result.statusCode === 404 || result.statusCode === 401) {
        failedEndpoints.push(sub.endpoint);
      }
    }

    // Remove invalid subscriptions
    if (failedEndpoints.length > 0) {
      console.log(`Removing ${failedEndpoints.length} invalid subscriptions`);
      await supabase.from("push_subscriptions").delete().in("endpoint", failedEndpoints);
    }

    return new Response(
      JSON.stringify({
        message: "Push notifications processed",
        sent: sentCount,
        total: subscriptions.length,
        removed: failedEndpoints.length,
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
