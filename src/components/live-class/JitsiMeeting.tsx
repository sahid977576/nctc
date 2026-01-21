import { useEffect, useRef, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Maximize2, Minimize2, PhoneOff, Video, Users, Circle, RefreshCw } from "lucide-react";

interface JitsiMeetingProps {
  roomName: string;
  displayName: string;
  email?: string;
  isHost?: boolean;
  classTitle?: string;
  isVideoCall?: boolean;
  onLeave?: () => void;
  onParticipantJoined?: (participant: any) => void;
  onParticipantLeft?: (participant: any) => void;
  onRecordingStarted?: () => void;
  onRecordingStopped?: (recordingUrl?: string) => void;
}

declare global {
  interface Window {
    JitsiMeetExternalAPI: any;
  }
}

const generateSecureRoomName = (liveClassId: string): string => {
  const hash = btoa(liveClassId).replace(/[^a-zA-Z0-9]/g, '').substring(0, 16);
  return `NCTC_${hash}`;
};

const JitsiMeeting = ({
  roomName,
  displayName,
  email,
  isHost = false,
  classTitle,
  isVideoCall = false,
  onLeave,
  onParticipantJoined,
  onParticipantLeft,
  onRecordingStarted,
  onRecordingStopped,
}: JitsiMeetingProps) => {
  const jitsiContainerRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [participantCount, setParticipantCount] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [loadingTimeout, setLoadingTimeout] = useState(false);
  const [key, setKey] = useState(0);
  const recordingStateRef = useRef(false);

  const onLeaveRef = useRef(onLeave);
  const onParticipantJoinedRef = useRef(onParticipantJoined);
  const onParticipantLeftRef = useRef(onParticipantLeft);
  const onRecordingStartedRef = useRef(onRecordingStarted);
  const onRecordingStoppedRef = useRef(onRecordingStopped);

  useEffect(() => {
    onLeaveRef.current = onLeave;
    onParticipantJoinedRef.current = onParticipantJoined;
    onParticipantLeftRef.current = onParticipantLeft;
    onRecordingStartedRef.current = onRecordingStarted;
    onRecordingStoppedRef.current = onRecordingStopped;
  }, [onLeave, onParticipantJoined, onParticipantLeft, onRecordingStarted, onRecordingStopped]);

  const retryConnection = useCallback(() => {
    console.log("Retrying Jitsi connection...");
    if (apiRef.current) {
      try { apiRef.current.dispose(); } catch (e) {}
      apiRef.current = null;
    }
    if (jitsiContainerRef.current) {
      jitsiContainerRef.current.innerHTML = '';
    }
    setError(null);
    setIsLoading(true);
    setLoadingTimeout(false);
    setKey(prev => prev + 1);
  }, []);

  useEffect(() => {
    if (apiRef.current) return;

    let mounted = true;
    let timeoutId: NodeJS.Timeout;

    const init = async () => {
      try {
        // Show timeout after 20 seconds
        timeoutId = setTimeout(() => {
          if (mounted && isLoading) {
            setLoadingTimeout(true);
          }
        }, 20000);

        // Load Jitsi script if needed
        if (!window.JitsiMeetExternalAPI) {
          console.log("Loading Jitsi API script...");
          await new Promise<void>((resolve, reject) => {
            const script = document.createElement("script");
            script.src = "https://meet.jit.si/external_api.js";
            script.async = true;
            script.onload = () => {
              setTimeout(() => {
                if (window.JitsiMeetExternalAPI) {
                  resolve();
                } else {
                  reject(new Error("API not available"));
                }
              }, 500);
            };
            script.onerror = () => reject(new Error("Script load failed"));
            document.head.appendChild(script);
          });
        }

        if (!mounted || !jitsiContainerRef.current) return;

        console.log("Creating Jitsi meeting:", roomName);

        const api = new window.JitsiMeetExternalAPI("meet.jit.si", {
          roomName,
          width: "100%",
          height: "100%",
          parentNode: jitsiContainerRef.current,
          userInfo: { displayName, email: email || "" },
          configOverwrite: {
            startWithAudioMuted: !isHost,
            startWithVideoMuted: !isHost,
            prejoinPageEnabled: false,
            disableDeepLinking: true,
            enableWelcomePage: false,
            enableClosePage: false,
            toolbarButtons: [
              'camera', 'chat', 'desktop', 'fullscreen', 'hangup',
              'microphone', 'participants-pane', 'raisehand', 'settings',
              'tileview', 'toggle-camera', 'videoquality',
              ...(isHost ? ['recording', 'mute-everyone', 'security'] : []),
            ],
            enableLobby: false,
            enableInsecureRoomNameWarning: false,
            fileRecordingsEnabled: isHost,
            liveStreamingEnabled: isHost,
          },
          interfaceConfigOverwrite: {
            DISABLE_JOIN_LEAVE_NOTIFICATIONS: true,
            SHOW_JITSI_WATERMARK: false,
            SHOW_WATERMARK_FOR_GUESTS: false,
            SHOW_BRAND_WATERMARK: false,
            SHOW_POWERED_BY: false,
            SHOW_PROMOTIONAL_CLOSE_PAGE: false,
            MOBILE_APP_PROMO: false,
            DEFAULT_BACKGROUND: '#1a1a2e',
          },
        });

        apiRef.current = api;

        api.addListener("videoConferenceJoined", () => {
          console.log("Conference joined!");
          if (mounted) {
            setIsLoading(false);
            setLoadingTimeout(false);
            clearTimeout(timeoutId);
            if (classTitle) api.executeCommand('subject', classTitle);
          }
        });

        api.addListener("videoConferenceLeft", () => {
          console.log("Conference left");
          onLeaveRef.current?.();
        });

        api.addListener("participantJoined", (p: any) => {
          setParticipantCount(prev => prev + 1);
          onParticipantJoinedRef.current?.(p);
        });

        api.addListener("participantLeft", (p: any) => {
          setParticipantCount(prev => Math.max(1, prev - 1));
          onParticipantLeftRef.current?.(p);
        });

        api.addListener("readyToClose", () => onLeaveRef.current?.());

        api.addListener("recordingStatusChanged", (status: any) => {
          const newState = !!status.on;
          if (recordingStateRef.current !== newState) {
            recordingStateRef.current = newState;
            setIsRecording(newState);
            if (newState) onRecordingStartedRef.current?.();
            else onRecordingStoppedRef.current?.(status.link);
          }
        });

      } catch (err: any) {
        console.error("Jitsi init error:", err);
        if (mounted) {
          setError(err.message || "Failed to connect");
          setIsLoading(false);
        }
      }
    };

    init();

    return () => {
      mounted = false;
      clearTimeout(timeoutId);
      if (apiRef.current) {
        try { apiRef.current.dispose(); } catch (e) {}
        apiRef.current = null;
      }
    };
  }, [roomName, displayName, email, isHost, classTitle, key]);

  const handleLeave = useCallback(() => {
    apiRef.current?.executeCommand("hangup");
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      jitsiContainerRef.current?.parentElement?.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  }, []);

  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  if (error) {
    return (
      <Card className="w-full h-[600px] flex items-center justify-center">
        <CardContent className="text-center">
          <div className="w-20 h-20 rounded-full bg-destructive/20 flex items-center justify-center mx-auto mb-4">
            <Video className="w-10 h-10 text-destructive" />
          </div>
          <h3 className="text-lg font-semibold mb-2">Connection Error</h3>
          <p className="text-muted-foreground mb-6">{error}</p>
          <Button onClick={retryConnection} size="lg" className="gap-2">
            <RefreshCw className="w-4 h-4" />
            Try Again
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className={`relative bg-background rounded-lg overflow-hidden ${isFullscreen ? 'fixed inset-0 z-50' : 'w-full'}`}>
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 z-10 bg-gradient-to-b from-black/60 to-transparent p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {classTitle && <h2 className="text-white font-semibold text-lg">{classTitle}</h2>}
          <Badge className="bg-destructive animate-pulse">🔴 LIVE</Badge>
          <Badge variant="secondary" className="flex items-center gap-1">
            <Users className="w-3 h-3" />{participantCount}
          </Badge>
          {isRecording && (
            <Badge className="bg-destructive flex items-center gap-1">
              <Circle className="w-2 h-2 fill-current" />REC
            </Badge>
          )}
          {isHost && <Badge variant="outline" className="border-primary text-primary">Host</Badge>}
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="ghost" className="text-white hover:bg-white/20" onClick={toggleFullscreen}>
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </Button>
          <Button size="sm" variant="destructive" onClick={handleLeave}>
            <PhoneOff className="w-4 h-4 mr-1" />Leave
          </Button>
        </div>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="absolute inset-0 z-20 bg-background flex flex-col items-center justify-center">
          <div className="relative mb-6">
            <div className="w-20 h-20 rounded-full bg-primary/20 flex items-center justify-center">
              <Video className="w-10 h-10 text-primary animate-pulse" />
            </div>
            <div className="absolute inset-0 rounded-full border-4 border-primary/30 animate-ping" />
          </div>
          <p className="text-lg font-medium mb-1">
            {isVideoCall ? "Connecting call..." : "Joining live class..."}
          </p>
          <p className="text-sm text-muted-foreground">Please allow camera and microphone</p>
          <div className="mt-6 flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: "0ms" }} />
            <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: "150ms" }} />
            <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: "300ms" }} />
          </div>
          {loadingTimeout && (
            <div className="mt-8 text-center">
              <p className="text-sm text-muted-foreground mb-3">Taking longer than expected?</p>
              <Button onClick={retryConnection} variant="outline" size="sm" className="gap-2">
                <RefreshCw className="w-4 h-4" />Retry
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Jitsi Container */}
      <div ref={jitsiContainerRef} className={`w-full ${isFullscreen ? 'h-screen' : 'h-[600px] md:h-[700px]'}`} />
    </div>
  );
};

export { JitsiMeeting, generateSecureRoomName };
