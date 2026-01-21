import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import VideoCallModal from "./VideoCallModal";
import { useRingtone } from "@/hooks/useRingtone";

interface IncomingCall {
  id: string;
  caller_id: string;
  receiver_id: string;
  room_name: string;
  call_type: "video" | "audio";
  status: string;
  caller_name?: string;
  caller_avatar?: string;
}

const IncomingCallNotification = () => {
  const { profile } = useAuth();
  const [incomingCall, setIncomingCall] = useState<IncomingCall | null>(null);
  const [showCallModal, setShowCallModal] = useState(false);
  const { startRingtone, stopRingtone } = useRingtone();

  // Start/stop ringtone when incoming call state changes
  useEffect(() => {
    if (incomingCall && showCallModal) {
      startRingtone();
    } else {
      stopRingtone();
    }
  }, [incomingCall, showCallModal, startRingtone, stopRingtone]);

  useEffect(() => {
    if (!profile?.id) return;

    // Subscribe to incoming calls
    const channel = supabase
      .channel("incoming-calls")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "video_calls",
          filter: `receiver_id=eq.${profile.id}`,
        },
        async (payload) => {
          const call = payload.new as IncomingCall;
          if (call.status === "ringing") {
            // Fetch caller info
            const { data: callerProfile } = await supabase
              .from("profiles")
              .select("full_name, avatar_url")
              .eq("id", call.caller_id)
              .single();

            setIncomingCall({
              ...call,
              caller_name: callerProfile?.full_name || "Unknown",
              caller_avatar: callerProfile?.avatar_url || undefined,
            });
            setShowCallModal(true);
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "video_calls",
          filter: `receiver_id=eq.${profile.id}`,
        },
        (payload) => {
          const call = payload.new as IncomingCall;
          // If call was ended by caller, close the modal
          if (call.status === "ended" || call.status === "missed") {
            if (incomingCall?.id === call.id) {
              stopRingtone();
              setShowCallModal(false);
              setIncomingCall(null);
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
      stopRingtone();
    };
  }, [profile?.id, stopRingtone]);

  const handleCallEnded = () => {
    stopRingtone();
    setIncomingCall(null);
  };

  if (!incomingCall) return null;

  return (
    <VideoCallModal
      isOpen={showCallModal}
      onClose={() => setShowCallModal(false)}
      callData={{
        id: incomingCall.id,
        roomName: incomingCall.room_name,
        callType: incomingCall.call_type as "video" | "audio",
        isIncoming: true,
        contactName: incomingCall.caller_name || "Unknown",
        contactAvatar: incomingCall.caller_avatar,
      }}
      currentUserName={profile?.full_name || "User"}
      currentUserEmail={profile?.email || undefined}
      onCallEnded={handleCallEnded}
    />
  );
};

export default IncomingCallNotification;
