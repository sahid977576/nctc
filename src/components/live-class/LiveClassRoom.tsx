import { useState, useEffect } from "react";
import { JitsiMeeting, generateSecureRoomName } from "./JitsiMeeting";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Video, ArrowLeft, Clock, Users, Calendar, Circle } from "lucide-react";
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
  const [participantCount, setParticipantCount] = useState(0);
  const [isRecording, setIsRecording] = useState(false);

  // Generate or use existing room name (stored in meeting_url field)
  const roomName = liveClass.meeting_url || generateSecureRoomName(liveClass.id);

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

  const handleRecordingStarted = () => {
    setIsRecording(true);
    toast({ title: "Recording started", description: "This session is being recorded." });
  };

  const handleRecordingStopped = (recordingUrl?: string) => {
    setIsRecording(false);
    toast({ 
      title: "Recording stopped", 
      description: recordingUrl ? "Recording saved successfully." : "Recording ended."
    });
  };

  // Pre-join lobby
  if (!hasJoined) {
    return (
      <div className="space-y-6">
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
                <div className="flex items-center gap-2 text-primary font-medium mb-2">
                  <Circle className="w-4 h-4" />
                  Recording Available
                </div>
                <p className="text-sm text-muted-foreground">
                  As a host, you can start recording during the session. Use the recording button in the meeting controls 
                  to save the session for students who missed it. Recording requires a connected Dropbox or YouTube account.
                </p>
              </div>
            )}

            <div className="flex flex-col gap-3">
              <Button 
                size="lg" 
                className="w-full text-lg py-6"
                onClick={handleJoin}
              >
                <Video className="w-5 h-5 mr-2" />
                {isHost ? "Start Class" : "Join Class"}
              </Button>
              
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

      <JitsiMeeting
        roomName={roomName}
        displayName={userName}
        email={userEmail}
        isHost={isHost}
        classTitle={liveClass.title}
        onLeave={handleLeave}
        onParticipantJoined={handleParticipantJoined}
        onParticipantLeft={handleParticipantLeft}
        onRecordingStarted={handleRecordingStarted}
        onRecordingStopped={handleRecordingStopped}
      />

      {/* Info bar below the meeting */}
      <Card>
        <CardContent className="py-3 flex items-center justify-between">
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <span>{liveClass.title}</span>
            {liveClass.courses?.title && (
              <>
                <span>•</span>
                <span>{liveClass.courses.title}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="flex items-center gap-1">
              <Users className="w-3 h-3" />
              {participantCount} participants
            </Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default LiveClassRoom;
