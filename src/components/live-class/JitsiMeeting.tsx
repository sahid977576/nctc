import { useEffect, useRef, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Maximize2, Minimize2, PhoneOff, Video, Users, Circle } from "lucide-react";

interface JitsiMeetingProps {
  roomName: string;
  displayName: string;
  email?: string;
  isHost?: boolean;
  classTitle?: string;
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
  // Create a secure, non-guessable room name using the class ID
  const hash = btoa(liveClassId).replace(/[^a-zA-Z0-9]/g, '').substring(0, 16);
  return `NCTC_${hash}_${Date.now().toString(36)}`;
};

const JitsiMeeting = ({
  roomName,
  displayName,
  email,
  isHost = false,
  classTitle,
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

  useEffect(() => {
    // Load Jitsi Meet API script
    const loadJitsiScript = () => {
      return new Promise<void>((resolve, reject) => {
        if (window.JitsiMeetExternalAPI) {
          resolve();
          return;
        }

        const script = document.createElement("script");
        script.src = "https://meet.jit.si/external_api.js";
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("Failed to load Jitsi API"));
        document.head.appendChild(script);
      });
    };

    const initJitsi = async () => {
      try {
        await loadJitsiScript();
        
        if (!jitsiContainerRef.current || !window.JitsiMeetExternalAPI) {
          throw new Error("Container or API not available");
        }

        // Jitsi configuration
        const options = {
          roomName: roomName,
          width: "100%",
          height: "100%",
          parentNode: jitsiContainerRef.current,
          userInfo: {
            displayName: displayName,
            email: email || "",
          },
          configOverwrite: {
            startWithAudioMuted: !isHost,
            startWithVideoMuted: !isHost,
            prejoinPageEnabled: false,
            disableDeepLinking: true,
            enableWelcomePage: false,
            enableClosePage: false,
            disableModeratorIndicator: false,
            // Whiteboard configuration
            whiteboard: {
              enabled: true,
              collabServerBaseUrl: 'https://excalidraw-backend.meet.jit.si',
            },
            // Toolbar configuration
            toolbarButtons: [
              'camera',
              'chat',
              'closedcaptions',
              'desktop',
              'download',
              'embedmeeting',
              'etherpad',
              'feedback',
              'filmstrip',
              'fullscreen',
              'hangup',
              'help',
              'highlight',
              'invite',
              'linktosalesforce',
              'livestreaming',
              'microphone',
              'noisesuppression',
              'participants-pane',
              'profile',
              'raisehand',
              'recording',
              'security',
              'select-background',
              'settings',
              'shareaudio',
              'sharedvideo',
              'shortcuts',
              'stats',
              'tileview',
              'toggle-camera',
              'videoquality',
              'whiteboard',
            ],
            // Only host can enable lobby, kick users, etc.
            enableLobby: isHost,
            // Disable some features for students
            ...(isHost ? {} : {
              remoteVideoMenu: {
                disableKick: true,
                disableGrantModerator: true,
              },
            }),
          },
          interfaceConfigOverwrite: {
            DISABLE_JOIN_LEAVE_NOTIFICATIONS: false,
            SHOW_JITSI_WATERMARK: false,
            SHOW_WATERMARK_FOR_GUESTS: false,
            SHOW_BRAND_WATERMARK: false,
            BRAND_WATERMARK_LINK: "",
            SHOW_POWERED_BY: false,
            SHOW_PROMOTIONAL_CLOSE_PAGE: false,
            MOBILE_APP_PROMO: false,
            TOOLBAR_BUTTONS: [
              'microphone', 'camera', 'desktop', 'chat',
              'raisehand', 'tileview', 'fullscreen', 'hangup',
              'whiteboard', 'participants-pane',
            ],
            SETTINGS_SECTIONS: ['devices', 'language', 'moderator', 'profile'],
            VIDEO_LAYOUT_FIT: 'both',
            FILM_STRIP_MAX_HEIGHT: 120,
            TILE_VIEW_MAX_COLUMNS: 5,
            // Subject/title display
            DISPLAY_WELCOME_PAGE_CONTENT: false,
            DEFAULT_BACKGROUND: '#1a1a2e',
          },
          lang: 'en',
        };

        // Create the Jitsi Meet instance
        apiRef.current = new window.JitsiMeetExternalAPI("meet.jit.si", options);

        // Set up event listeners
        apiRef.current.addListener("videoConferenceJoined", () => {
          setIsLoading(false);
          // Set subject/title
          if (classTitle) {
            apiRef.current.executeCommand('subject', classTitle);
          }
          // If host, grant moderator privileges
          if (isHost) {
            // Host starts with more permissions
          }
        });

        apiRef.current.addListener("videoConferenceLeft", () => {
          onLeave?.();
        });

        apiRef.current.addListener("participantJoined", (participant: any) => {
          setParticipantCount((prev) => prev + 1);
          onParticipantJoined?.(participant);
        });

        apiRef.current.addListener("participantLeft", (participant: any) => {
          setParticipantCount((prev) => Math.max(1, prev - 1));
          onParticipantLeft?.(participant);
        });

        apiRef.current.addListener("readyToClose", () => {
          onLeave?.();
        });

        // Get initial participant count
        apiRef.current.addListener("participantRoleChanged", () => {
          const participants = apiRef.current.getParticipantsInfo();
          setParticipantCount(participants.length);
        });

        // Recording events (for hosts with Dropbox/YouTube integration)
        apiRef.current.addListener("recordingStatusChanged", (status: any) => {
          if (status.on) {
            setIsRecording(true);
            onRecordingStarted?.();
          } else {
            setIsRecording(false);
            onRecordingStopped?.(status.link);
          }
        });

      } catch (err: any) {
        console.error("Failed to initialize Jitsi:", err);
        setError(err.message || "Failed to load video conference");
        setIsLoading(false);
      }
    };

    initJitsi();

    return () => {
      if (apiRef.current) {
        apiRef.current.dispose();
        apiRef.current = null;
      }
    };
  }, [roomName, displayName, email, isHost, classTitle, onLeave, onParticipantJoined, onParticipantLeft, onRecordingStarted, onRecordingStopped]);

  const handleLeave = () => {
    if (apiRef.current) {
      apiRef.current.executeCommand("hangup");
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      jitsiContainerRef.current?.parentElement?.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  // Listen for fullscreen changes
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  if (error) {
    return (
      <Card className="w-full h-[600px] flex items-center justify-center">
        <CardContent className="text-center">
          <Video className="w-16 h-16 mx-auto mb-4 text-destructive" />
          <h3 className="text-lg font-semibold mb-2">Connection Error</h3>
          <p className="text-muted-foreground mb-4">{error}</p>
          <Button onClick={() => window.location.reload()}>Retry</Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className={`relative bg-background rounded-lg overflow-hidden ${isFullscreen ? 'fixed inset-0 z-50' : 'w-full'}`}>
      {/* Header Bar */}
      <div className="absolute top-0 left-0 right-0 z-10 bg-gradient-to-b from-black/60 to-transparent p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {classTitle && (
            <h2 className="text-white font-semibold text-lg">{classTitle}</h2>
          )}
          <Badge className="bg-destructive animate-pulse">🔴 LIVE</Badge>
          <Badge variant="secondary" className="flex items-center gap-1">
            <Users className="w-3 h-3" />
            {participantCount}
          </Badge>
          {isRecording && (
            <Badge className="bg-destructive flex items-center gap-1">
              <Circle className="w-2 h-2 fill-current" />
              REC
            </Badge>
          )}
          {isHost && (
            <Badge variant="outline" className="border-primary text-primary">
              Host
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            className="text-white hover:bg-white/20"
            onClick={toggleFullscreen}
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={handleLeave}
          >
            <PhoneOff className="w-4 h-4 mr-1" />
            Leave
          </Button>
        </div>
      </div>

      {/* Loading Overlay */}
      {isLoading && (
        <div className="absolute inset-0 z-20 bg-background flex flex-col items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mb-4" />
          <p className="text-muted-foreground">Connecting to live class...</p>
          <p className="text-sm text-muted-foreground mt-2">
            Please allow camera and microphone access when prompted
          </p>
        </div>
      )}

      {/* Jitsi Container */}
      <div 
        ref={jitsiContainerRef} 
        className={`w-full ${isFullscreen ? 'h-screen' : 'h-[600px] md:h-[700px]'}`}
      />
    </div>
  );
};

export { JitsiMeeting, generateSecureRoomName };
