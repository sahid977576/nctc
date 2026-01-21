import { useState, useEffect, useCallback } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Phone, PhoneOff, Video, VideoOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import WebRTCMeeting, { generateRoomId } from "@/components/webrtc/WebRTCMeeting";

interface VideoCallModalProps {
  isOpen: boolean;
  onClose: () => void;
  callData: {
    id: string;
    roomName: string;
    callType: "video" | "audio";
    isIncoming: boolean;
    contactName: string;
    contactAvatar?: string;
  } | null;
  currentUserName: string;
  currentUserEmail?: string;
  onCallEnded?: () => void;
}

const VideoCallModal = ({
  isOpen,
  onClose,
  callData,
  currentUserName,
  currentUserEmail,
  onCallEnded,
}: VideoCallModalProps) => {
  const [callStatus, setCallStatus] = useState<"ringing" | "active" | "ended">("ringing");
  const [callDuration, setCallDuration] = useState(0);

  // Call duration timer
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (callStatus === "active") {
      interval = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [callStatus]);

  // Reset state when call data changes
  useEffect(() => {
    if (callData) {
      setCallStatus(callData.isIncoming ? "ringing" : "active");
      setCallDuration(0);
    }
  }, [callData?.id]);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const handleAcceptCall = async () => {
    if (!callData) return;
    
    await supabase
      .from("video_calls")
      .update({ status: "active", started_at: new Date().toISOString() })
      .eq("id", callData.id);
    
    setCallStatus("active");
  };

  const handleDeclineCall = async () => {
    if (!callData) return;
    
    await supabase
      .from("video_calls")
      .update({ status: "declined", ended_at: new Date().toISOString() })
      .eq("id", callData.id);
    
    onCallEnded?.();
    onClose();
  };

  const handleEndCall = useCallback(async () => {
    if (!callData) return;
    
    await supabase
      .from("video_calls")
      .update({ status: "ended", ended_at: new Date().toISOString() })
      .eq("id", callData.id);
    
    setCallStatus("ended");
    onCallEnded?.();
  }, [callData, onCallEnded]);

  const handleLeave = () => {
    handleEndCall();
    onClose();
  };

  if (!callData) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleLeave()}>
      <DialogContent className="max-w-4xl h-[80vh] p-0 overflow-hidden">
        {callStatus === "ringing" && callData.isIncoming ? (
          // Incoming call UI
          <div className="flex flex-col items-center justify-center h-full bg-gradient-to-b from-primary/20 to-background p-8">
            <div className="relative mb-6">
              <Avatar className="w-32 h-32 ring-4 ring-primary/50 animate-pulse">
                <AvatarImage src={callData.contactAvatar} />
                <AvatarFallback className="text-3xl">
                  {getInitials(callData.contactName)}
                </AvatarFallback>
              </Avatar>
              <div className="absolute -bottom-2 left-1/2 -translate-x-1/2">
                {callData.callType === "video" ? (
                  <Video className="w-8 h-8 text-primary" />
                ) : (
                  <Phone className="w-8 h-8 text-primary" />
                )}
              </div>
            </div>
            
            <h2 className="text-2xl font-bold mb-2">{callData.contactName}</h2>
            <p className="text-muted-foreground mb-8">
              Incoming {callData.callType} call...
            </p>
            
            <div className="flex items-center gap-6">
              <Button
                size="lg"
                variant="destructive"
                className="rounded-full w-16 h-16"
                onClick={handleDeclineCall}
              >
                <PhoneOff className="w-6 h-6" />
              </Button>
              <Button
                size="lg"
                className="rounded-full w-16 h-16 bg-primary hover:bg-primary/90 text-primary-foreground"
                onClick={handleAcceptCall}
              >
                {callData.callType === "video" ? (
                  <Video className="w-6 h-6" />
                ) : (
                  <Phone className="w-6 h-6" />
                )}
              </Button>
            </div>
          </div>
        ) : callStatus === "active" ? (
          // Active call UI with WebRTC
          <div className="h-full relative">
            <WebRTCMeeting
              roomId={callData.roomName}
              displayName={currentUserName}
              email={currentUserEmail}
              isHost={!callData.isIncoming}
              classTitle={`Call with ${callData.contactName}`}
              onLeave={handleLeave}
            />
            <div className="absolute bottom-20 left-1/2 -translate-x-1/2 bg-background/80 px-4 py-2 rounded-full backdrop-blur">
              <span className="font-mono text-sm">{formatDuration(callDuration)}</span>
            </div>
          </div>
        ) : (
          // Call ended UI
          <div className="flex flex-col items-center justify-center h-full p-8">
            <Avatar className="w-24 h-24 mb-4">
              <AvatarImage src={callData.contactAvatar} />
              <AvatarFallback className="text-2xl">
                {getInitials(callData.contactName)}
              </AvatarFallback>
            </Avatar>
            <h2 className="text-xl font-semibold mb-2">Call Ended</h2>
            <p className="text-muted-foreground mb-4">
              Duration: {formatDuration(callDuration)}
            </p>
            <Button onClick={onClose}>Close</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default VideoCallModal;
