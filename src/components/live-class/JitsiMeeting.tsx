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
  isVideoCall?: boolean; // true for 1-on-1 video calls, false for live classes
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
  const initializingRef = useRef(false);
  const recordingStateRef = useRef(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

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
    setError(null);
    setIsLoading(true);
    setLoadingTimeout(false);
    initializingRef.current = false;
    
    if (apiRef.current) {
      try {
        apiRef.current.dispose();
      } catch (e) {}
      apiRef.current = null;
    }
    
    // Clear container and re-initialize
    if (jitsiContainerRef.current) {
      jitsiContainerRef.current.innerHTML = '';
    }
    
    // Small delay then re-trigger useEffect
    setTimeout(() => {
      initializingRef.current = false;
      setError(null);
    }, 100);
  }, []);

  useEffect(() => {
    // Only skip if we already have an active API instance
    if (apiRef.current) {
      return;
    }
    
    // Prevent double initialization
    if (initializingRef.current) {
      return;
    }
    initializingRef.current = true;

    // Set loading timeout - show retry button after 45 seconds for slow connections
    timeoutRef.current = setTimeout(() => {
      if (isLoading && !apiRef.current) {
        setLoadingTimeout(true);
      }
    }, 45000);

    const loadJitsiScript = (): Promise<void> => {
      return new Promise((resolve, reject) => {
        // If API already available, resolve immediately
        if (window.JitsiMeetExternalAPI) {
          resolve();
          return;
        }

        // Check for existing script
        const existingScript = document.querySelector('script[src="https://meet.jit.si/external_api.js"]');
        
        if (existingScript) {
          // Script exists, wait for it to load
          let attempts = 0;
          const maxAttempts = 100; // 10 seconds max
          const checkLoaded = setInterval(() => {
            attempts++;
            if (window.JitsiMeetExternalAPI) {
              clearInterval(checkLoaded);
              resolve();
            } else if (attempts >= maxAttempts) {
              clearInterval(checkLoaded);
              // Remove failed script and try again
              existingScript.remove();
              loadFreshScript();
            }
          }, 100);
          return;
        }

        loadFreshScript();
        
        function loadFreshScript() {
          const script = document.createElement("script");
          script.src = "https://meet.jit.si/external_api.js";
          script.async = true;
          
          script.onload = () => {
            // Give API time to initialize
            let checkCount = 0;
            const checkInterval = setInterval(() => {
              checkCount++;
              if (window.JitsiMeetExternalAPI) {
                clearInterval(checkInterval);
                resolve();
              } else if (checkCount > 20) { // 2 seconds max
                clearInterval(checkInterval);
                reject(new Error("Jitsi API not available after load"));
              }
            }, 100);
          };
          
          script.onerror = () => reject(new Error("Failed to load Jitsi API - check internet connection"));
          document.head.appendChild(script);
        }
      });
    };

    const initJitsi = async () => {
      try {
        await loadJitsiScript();
        
        if (!jitsiContainerRef.current) {
          throw new Error("Container not available");
        }

        if (!window.JitsiMeetExternalAPI) {
          throw new Error("Jitsi API not loaded");
        }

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
            toolbarButtons: [
              'camera',
              'chat',
              'desktop',
              'fullscreen',
              'hangup',
              'microphone',
              'participants-pane',
              'raisehand',
              'settings',
              'tileview',
              'toggle-camera',
              'videoquality',
              ...(isHost ? ['recording', 'mute-everyone', 'security'] : []),
            ],
            enableLobby: false,
            enableInsecureRoomNameWarning: false,
            hideConferenceSubject: false,
            hideConferenceTimer: false,
            fileRecordingsEnabled: isHost,
            liveStreamingEnabled: isHost,
            enableAutomaticUrlCopy: false,
            disablePolls: true,
            disableReactions: false,
            disableSelfView: false,
            ...(isHost ? {} : {
              remoteVideoMenu: {
                disableKick: true,
                disableGrantModerator: true,
                disablePrivateChat: false,
              },
            }),
          },
          interfaceConfigOverwrite: {
            DISABLE_JOIN_LEAVE_NOTIFICATIONS: true,
            SHOW_JITSI_WATERMARK: false,
            SHOW_WATERMARK_FOR_GUESTS: false,
            SHOW_BRAND_WATERMARK: false,
            BRAND_WATERMARK_LINK: "",
            SHOW_POWERED_BY: false,
            SHOW_PROMOTIONAL_CLOSE_PAGE: false,
            MOBILE_APP_PROMO: false,
            SETTINGS_SECTIONS: ['devices', 'language', 'profile'],
            VIDEO_LAYOUT_FIT: 'both',
            FILM_STRIP_MAX_HEIGHT: 120,
            TILE_VIEW_MAX_COLUMNS: 5,
            DISPLAY_WELCOME_PAGE_CONTENT: false,
            DEFAULT_BACKGROUND: '#1a1a2e',
            TOOLBAR_ALWAYS_VISIBLE: false,
            INITIAL_TOOLBAR_TIMEOUT: 4000,
            TOOLBAR_TIMEOUT: 4000,
          },
          lang: 'en',
        };

        const api = new window.JitsiMeetExternalAPI("meet.jit.si", options);
        apiRef.current = api;

        api.addListener("videoConferenceJoined", () => {
          console.log("Jitsi: Conference joined successfully");
          setIsLoading(false);
          setLoadingTimeout(false);
          if (timeoutRef.current) {
            clearTimeout(timeoutRef.current);
          }
          if (classTitle) {
            api.executeCommand('subject', classTitle);
          }
        });

        api.addListener("videoConferenceLeft", () => {
          console.log("Jitsi: Conference left");
          onLeaveRef.current?.();
        });

        api.addListener("participantJoined", (participant: any) => {
          setParticipantCount((prev) => prev + 1);
          onParticipantJoinedRef.current?.(participant);
        });

        api.addListener("participantLeft", (participant: any) => {
          setParticipantCount((prev) => Math.max(1, prev - 1));
          onParticipantLeftRef.current?.(participant);
        });

        api.addListener("readyToClose", () => {
          console.log("Jitsi: Ready to close");
          onLeaveRef.current?.();
        });

        setTimeout(() => {
          if (apiRef.current) {
            try {
              const participants = apiRef.current.getParticipantsInfo();
              if (participants && participants.length > 0) {
                setParticipantCount(participants.length);
              }
            } catch (e) {
              console.log("Could not get participant count");
            }
          }
        }, 2000);

        api.addListener("recordingStatusChanged", (status: any) => {
          const newState = !!status.on;
          if (recordingStateRef.current !== newState) {
            recordingStateRef.current = newState;
            setIsRecording(newState);
            if (newState) {
              onRecordingStartedRef.current?.();
            } else {
              onRecordingStoppedRef.current?.(status.link);
            }
          }
        });

        api.addListener("errorOccurred", (error: any) => {
          console.error("Jitsi error:", error);
        });

      } catch (err: any) {
        console.error("Failed to initialize Jitsi:", err);
        setError(err.message || "Failed to load video conference");
        setIsLoading(false);
        initializingRef.current = false;
      }
    };

    initJitsi();

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      if (apiRef.current) {
        try {
          apiRef.current.dispose();
        } catch (e) {
          console.log("Error disposing Jitsi API");
        }
        apiRef.current = null;
      }
      initializingRef.current = false;
    };
  }, [roomName, displayName, email, isHost, classTitle, error]);

  const handleLeave = useCallback(() => {
    if (apiRef.current) {
      apiRef.current.executeCommand("hangup");
    }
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
          <div className="w-20 h-20 rounded-full bg-destructive/20 flex items-center justify-center mx-auto mb-4">
            <Video className="w-10 h-10 text-destructive" />
          </div>
          <h3 className="text-lg font-semibold mb-2">
            {isVideoCall ? "Call Failed" : "Connection Error"}
          </h3>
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
          {/* Animated connecting visual */}
          <div className="relative mb-6">
            <div className="w-20 h-20 rounded-full bg-primary/20 flex items-center justify-center">
              <Video className="w-10 h-10 text-primary animate-pulse" />
            </div>
            <div className="absolute inset-0 rounded-full border-4 border-primary/30 animate-ping" />
            <div className="absolute inset-0 rounded-full border-2 border-primary animate-pulse" />
          </div>
          
          <p className="text-lg font-medium text-foreground mb-1">
            {isVideoCall ? "Connecting call..." : "Joining live class..."}
          </p>
          <p className="text-sm text-muted-foreground">
            Please allow camera and microphone access
          </p>
          
          {/* Connection steps indicator */}
          <div className="mt-6 flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: "0ms" }} />
            <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: "150ms" }} />
            <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: "300ms" }} />
          </div>
          
          {loadingTimeout && (
            <div className="mt-8 text-center">
              <p className="text-sm text-muted-foreground mb-3">
                Taking longer than expected? Try reconnecting.
              </p>
              <Button onClick={retryConnection} variant="outline" size="sm" className="gap-2">
                <RefreshCw className="w-4 h-4" />
                Retry
              </Button>
            </div>
          )}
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
