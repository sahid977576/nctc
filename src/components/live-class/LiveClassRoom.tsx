import { useState, useEffect } from "react";
import WebRTCMeeting, { generateRoomId } from "@/components/webrtc/WebRTCMeeting";
import DeviceTestModal from "@/components/webrtc/DeviceTestModal";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Video, ArrowLeft, Clock, Users, Calendar, Circle, Copy, Check, Settings } from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface LiveClassData {
  id: string;
  title: string;
  description?: string;
  scheduled_at: string;
  duration_minutes: number;
  status: string;
  meeting_url?: string;
  courses?: { title: string } | null;
}

interface LiveClassRoomProps {
  liveClass: LiveClassData;
  userName: string;
  userEmail?: string;
  userId?: string;
  isHost?: boolean;
  onLeave: () => void;
  onEndClass?: () => void;
}

const LiveClassRoom = ({
  liveClass,
  userName,
  userEmail,
  userId,
  isHost = false,
  onLeave,
  onEndClass,
}: LiveClassRoomProps) => {
  const { toast } = useToast();
  const [hasJoined, setHasJoined] = useState(false);
  const [showDeviceTest, setShowDeviceTest] = useState(false);
  const [participantCount, setParticipantCount] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [copied, setCopied] = useState(false);

  // Generate or use existing room name
  const roomId = liveClass.meeting_url || generateRoomId();

  // Update left_at when leaving
  const recordLeaveTime = async () => {
    if (!userId || isHost) return;
    
    try {
      await supabase
        .from("live_class_attendees")
        .update({ left_at: new Date().toISOString() })
        .eq("live_class_id", liveClass.id)
        .eq("student_id", userId);
    } catch (error) {
      console.error("Failed to record leave time:", error);
    }
  };

  // Handle page unload/close
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (hasJoined && !isHost && userId) {
        // Use sendBeacon for reliable unload tracking
        navigator.sendBeacon(
          `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/live_class_attendees?live_class_id=eq.${liveClass.id}&student_id=eq.${userId}`,
          JSON.stringify({ left_at: new Date().toISOString() })
        );
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasJoined, isHost, userId, liveClass.id]);

  const handleTestDevices = () => {
    setShowDeviceTest(true);
  };

  const handleDeviceTestConfirm = () => {
    setShowDeviceTest(false);
    setHasJoined(true);
  };

  const handleJoin = () => {
    setHasJoined(true);
  };

  const handleLeave = async () => {
    await recordLeaveTime();
    setHasJoined(false);
    onLeave();
  };

  const handleParticipantJoined = () => {
    setParticipantCount((prev) => prev + 1);
  };

  const handleParticipantLeft = () => {
    setParticipantCount((prev) => Math.max(0, prev - 1));
  };

  const handleCopyRoomId = () => {
    navigator.clipboard.writeText(roomId);
    setCopied(true);
    toast({ title: "Room ID copied!", description: "Share this with your students." });
    setTimeout(() => setCopied(false), 2000);
  };

  // Pre-join lobby
  if (!hasJoined) {
    return (
      <div className="space-y-6">
        {/* Device Test Modal */}
        <DeviceTestModal
          isOpen={showDeviceTest}
          onClose={() => setShowDeviceTest(false)}
          onConfirm={handleDeviceTestConfirm}
        />

        <Button variant="ghost" onClick={onLeave} className="gap-2">
          <ArrowLeft className="w-4 h-4" />
          Back to Live Classes
        </Button>

        <Card className="max-w-2xl mx-auto">
          <CardHeader className="text-center">
            <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-primary/10 flex items-center justify-center">
              <Video className="w-10 h-10 text-primary" />
            </div>
            <CardTitle className="text-2xl">{liveClass.title}</CardTitle>
            {liveClass.description && (
              <CardDescription className="text-base mt-2">
                {liveClass.description}
              </CardDescription>
            )}
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex flex-wrap justify-center gap-4">
              <Badge variant="outline" className="px-3 py-1 text-sm flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                {format(new Date(liveClass.scheduled_at), "MMM d, yyyy")}
              </Badge>
              <Badge variant="outline" className="px-3 py-1 text-sm flex items-center gap-2">
                <Clock className="w-4 h-4" />
                {format(new Date(liveClass.scheduled_at), "h:mm a")}
              </Badge>
              <Badge variant="outline" className="px-3 py-1 text-sm flex items-center gap-2">
                <Clock className="w-4 h-4" />
                {liveClass.duration_minutes} min
              </Badge>
              {liveClass.courses?.title && (
                <Badge variant="secondary" className="px-3 py-1 text-sm">
                  {liveClass.courses.title}
                </Badge>
              )}
            </div>

            {liveClass.status === "live" && (
              <div className="flex justify-center">
                <Badge className="bg-primary animate-pulse text-lg px-4 py-2">
                  🔴 Class is Live Now
                </Badge>
              </div>
            )}

            <div className="bg-muted/50 rounded-lg p-4 space-y-3">
              <h4 className="font-semibold">Before joining:</h4>
              <ul className="text-sm text-muted-foreground space-y-2">
                <li className="flex items-start gap-2">
                  <span className="text-primary">✓</span>
                  Make sure your camera and microphone are working
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary">✓</span>
                  Use headphones for better audio quality
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary">✓</span>
                  Find a quiet, well-lit space
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary">✓</span>
                  Close unnecessary browser tabs for better performance
                </li>
              </ul>
            </div>

            {isHost && (
              <div className="bg-primary/5 border border-primary/20 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-primary font-medium mb-2">
                      <Circle className="w-4 h-4" />
                      Room ID: {roomId}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Share this Room ID with students so they can join.
                    </p>
                  </div>
                  <Button variant="outline" onClick={handleCopyRoomId}>
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-3">
              <div className="flex gap-3">
                <Button 
                  variant="outline"
                  size="lg" 
                  className="flex-1 text-lg py-6"
                  onClick={handleTestDevices}
                >
                  <Settings className="w-5 h-5 mr-2" />
                  Test Devices
                </Button>
                <Button 
                  size="lg" 
                  className="flex-1 text-lg py-6"
                  onClick={handleJoin}
                >
                  <Video className="w-5 h-5 mr-2" />
                  {isHost ? "Start Class" : "Join Class"}
                </Button>
              </div>
              
              {isHost && onEndClass && (
                <p className="text-center text-sm text-muted-foreground">
                  As the host, you can end the class for all participants when you leave.
                </p>
              )}
            </div>

            <div className="text-center text-sm text-muted-foreground">
              <p>You'll join as: <strong>{userName}</strong></p>
              {isHost && (
                <p className="text-primary font-medium mt-1">You are the host of this class</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Active meeting view
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Button variant="ghost" onClick={handleLeave} className="gap-2">
          <ArrowLeft className="w-4 h-4" />
          Leave Class
        </Button>
        
        <div className="flex items-center gap-2">
          {isRecording && (
            <Badge className="bg-destructive flex items-center gap-1">
              <Circle className="w-2 h-2 fill-current animate-pulse" />
              Recording
            </Badge>
          )}
          {isHost && onEndClass && (
            <Button variant="destructive" onClick={onEndClass}>
              End Class for All
            </Button>
          )}
        </div>
      </div>

      <WebRTCMeeting
        roomId={roomId}
        displayName={userName}
        email={userEmail}
        isHost={isHost}
        classTitle={liveClass.title}
        onLeave={handleLeave}
        onParticipantJoined={handleParticipantJoined}
        onParticipantLeft={handleParticipantLeft}
      />
    </div>
  );
};

export default LiveClassRoom;
