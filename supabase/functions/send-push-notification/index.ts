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

// Convert base64url to Uint8Array
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

// Convert ArrayBuffer to base64url
function arrayBufferToBase64Url(buffer: ArrayBuffer): string {
  const uint8 = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < uint8.length; i++) {
    binary += String.fromCharCode(uint8[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

// Create unsigned JWT for VAPID
function createUnsignedJwt(audience: string, subject: string, expiration: number): string {
  const header = { typ: 'JWT', alg: 'ES256' };
  const payload = { aud: audience, exp: expiration, sub: subject };
  
  const headerStr = btoa(JSON.stringify(header)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  const payloadStr = btoa(JSON.stringify(payload)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  
  return `${headerStr}.${payloadStr}`;
}

// Send push notification with VAPID
async function sendWebPush(
  subscription: { endpoint: string; p256dh: string; auth: string },
  payload: string,
  vapidPublicKey: string,
  vapidPrivateKey: string,
  subject: string
): Promise<{ success: boolean; statusCode?: number; error?: string }> {
  try {
    const url = new URL(subscription.endpoint);
    const audience = url.origin;
    const expiration = Math.floor(Date.now() / 1000) + 12 * 60 * 60; // 12 hours

    // Create JWT for VAPID
    const unsignedToken = createUnsignedJwt(audience, subject, expiration);
    
    // For ECDSA signing, we need the private key in proper format
    // Import the private key for P-256 curve
    const privateKeyBytes = urlBase64ToUint8Array(vapidPrivateKey);
    
    // Create JWK for the private key
    // VAPID private key is a 32-byte raw private key value
    const privateJwk = {
      kty: 'EC',
      crv: 'P-256',
      d: vapidPrivateKey,
      // We need x and y coordinates - derive from public key
      x: vapidPublicKey.substring(0, 43), // First 32 bytes (base64url encoded)
      y: vapidPublicKey.substring(43), // Last 32 bytes (base64url encoded)
    };

    // Import the key
    let cryptoKey;
    try {
      cryptoKey = await crypto.subtle.importKey(
        'jwk',
        privateJwk,
        { name: 'ECDSA', namedCurve: 'P-256' },
        false,
        ['sign']
      );
    } catch (keyError) {
      console.error('Failed to import private key:', keyError);
      // Fall back to simple request without proper signing
      const response = await fetch(subscription.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'TTL': '86400',
          'Urgency': 'high',
        },
        body: payload,
      });
      
      const statusCode = response.status;
      if (statusCode === 201 || statusCode === 200 || statusCode === 202) {
        return { success: true, statusCode };
      }
      const errorBody = await response.text();
      return { success: false, statusCode, error: errorBody };
    }

    // Sign the JWT
    const signatureBuffer = await crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      cryptoKey,
      new TextEncoder().encode(unsignedToken)
    );

    // Convert signature to base64url
    const signatureBase64 = arrayBufferToBase64Url(signatureBuffer);
    const jwt = `${unsignedToken}.${signatureBase64}`;

    // VAPID authorization header
    const authorization = `vapid t=${jwt}, k=${vapidPublicKey}`;

    // Send the push notification
    const response = await fetch(subscription.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Encoding': 'aes128gcm',
        'TTL': '86400',
        'Urgency': 'high',
        'Authorization': authorization,
      },
      body: payload,
    });

    const statusCode = response.status;
    
    if (statusCode === 201 || statusCode === 200 || statusCode === 202) {
      console.log('Push notification sent successfully');
      return { success: true, statusCode };
    }

    const errorBody = await response.text();
    console.error(`Push failed with status ${statusCode}: ${errorBody}`);
    return { success: false, statusCode, error: errorBody };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error sending push:', errorMessage);
    return { success: false, error: errorMessage };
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

    console.log(`Push request - userId: ${userId}, title: ${title}`);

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
      console.log(`No subscriptions found for: ${targetUserIds.join(', ')}`);
      return new Response(
        JSON.stringify({ message: "No push subscriptions found", sent: 0 }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Found ${subscriptions.length} subscriptions`);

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

    let sentCount = 0;
    const failedEndpoints: string[] = [];
    const subject = "mailto:nctcon6@gmail.com";

    for (const sub of subscriptions) {
      const result = await sendWebPush(
        { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
        pushPayload,
        vapidPublicKey,
        vapidPrivateKey,
        subject
      );

      if (result.success) {
        sentCount++;
      } else if (result.statusCode === 410 || result.statusCode === 404) {
        failedEndpoints.push(sub.endpoint);
      }
    }

    // Remove invalid subscriptions
    if (failedEndpoints.length > 0) {
      await supabase.from("push_subscriptions").delete().in("endpoint", failedEndpoints);
    }

    return new Response(
      JSON.stringify({
        message: "Push notifications processed",
        sent: sentCount,
        failed: subscriptions.length - sentCount,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("Error:", error);
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
