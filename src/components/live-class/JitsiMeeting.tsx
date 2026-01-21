import { useEffect, useRef, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Maximize2, Minimize2, PhoneOff, Video, Users, Circle, RefreshCw, Wifi, WifiOff, Mic, Camera } from "lucide-react";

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

type ConnectionQuality = "excellent" | "good" | "fair" | "poor" | "disconnected";
type LoadingState = "checking-permissions" | "loading-api" | "connecting" | "ready" | "error";

declare global {
  interface Window {
    JitsiMeetExternalAPI: any;
  }
}

const generateSecureRoomName = (liveClassId: string): string => {
  const hash = btoa(liveClassId).replace(/[^a-zA-Z0-9]/g, '').substring(0, 16);
  return `NCTC_${hash}`;
};

const ConnectionQualityIndicator = ({ quality }: { quality: ConnectionQuality }) => {
  const config = {
    excellent: { bars: 4, color: "bg-green-500", label: "Excellent connection" },
    good: { bars: 3, color: "bg-green-400", label: "Good connection" },
    fair: { bars: 2, color: "bg-yellow-500", label: "Fair connection" },
    poor: { bars: 1, color: "bg-red-500", label: "Poor connection" },
    disconnected: { bars: 0, color: "bg-gray-500", label: "Disconnected" },
  };

  const { bars, color, label } = config[quality];

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="flex items-center gap-1 px-2 py-1 rounded-md bg-black/40">
            {quality === "disconnected" ? (
              <WifiOff className="w-3 h-3 text-gray-400" />
            ) : (
              <Wifi className={`w-3 h-3 ${bars >= 3 ? "text-green-400" : bars >= 2 ? "text-yellow-400" : "text-red-400"}`} />
            )}
            <div className="flex items-end gap-0.5 h-3">
              {[1, 2, 3, 4].map((bar) => (
                <div
                  key={bar}
                  className={`w-1 rounded-sm transition-all ${bar <= bars ? color : "bg-gray-600"}`}
                  style={{ height: `${bar * 3}px` }}
                />
              ))}
            </div>
          </div>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          <p>{label}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};

// Check if media devices are available
const checkMediaPermissions = async (): Promise<{ audio: boolean; video: boolean }> => {
  try {
    // Request permissions directly
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
    // Stop all tracks immediately after getting permissions
    stream.getTracks().forEach(track => track.stop());
    return { audio: true, video: true };
  } catch (err: any) {
    console.warn("Media permission check failed:", err.name);
    // Try audio only
    try {
      const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioStream.getTracks().forEach(track => track.stop());
      return { audio: true, video: false };
    } catch {
      return { audio: false, video: false };
    }
  }
};

// Load Jitsi API script with proper error handling
const loadJitsiAPI = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    // Check if already loaded
    if (window.JitsiMeetExternalAPI) {
      console.log("Jitsi API already loaded");
      resolve();
      return;
    }

    // Check if script is already being loaded
    const existingScript = document.querySelector('script[src*="external_api.js"]');
    if (existingScript) {
      // Wait for it to load
      const checkInterval = setInterval(() => {
        if (window.JitsiMeetExternalAPI) {
          clearInterval(checkInterval);
          resolve();
        }
      }, 100);
      
      setTimeout(() => {
        clearInterval(checkInterval);
        if (!window.JitsiMeetExternalAPI) {
          reject(new Error("Timeout waiting for existing script"));
        }
      }, 10000);
      return;
    }

    console.log("Loading Jitsi API script...");
    const script = document.createElement("script");
    script.src = "https://meet.jit.si/external_api.js";
    script.async = true;
    
    script.onload = () => {
      console.log("Script loaded, checking API...");
      // Give it a moment to initialize
      const checkInterval = setInterval(() => {
        if (window.JitsiMeetExternalAPI) {
          clearInterval(checkInterval);
          console.log("Jitsi API ready");
          resolve();
        }
      }, 50);
      
      setTimeout(() => {
        clearInterval(checkInterval);
        if (window.JitsiMeetExternalAPI) {
          resolve();
        } else {
          reject(new Error("API not available after script load"));
        }
      }, 5000);
    };
    
    script.onerror = () => {
      console.error("Failed to load Jitsi script");
      reject(new Error("Failed to load video conferencing service"));
    };
    
    document.head.appendChild(script);
  });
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
  const statsIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const mountedRef = useRef(true);
  
  const [loadingState, setLoadingState] = useState<LoadingState>("checking-permissions");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [participantCount, setParticipantCount] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [connectionQuality, setConnectionQuality] = useState<ConnectionQuality>("good");
  const [permissionStatus, setPermissionStatus] = useState<{ audio: boolean; video: boolean } | null>(null);
  const [initKey, setInitKey] = useState(0);

  // Stable refs for callbacks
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

  // Cleanup function
  const cleanup = useCallback(() => {
    console.log("Cleaning up Jitsi...");
    if (statsIntervalRef.current) {
      clearInterval(statsIntervalRef.current);
      statsIntervalRef.current = null;
    }
    if (apiRef.current) {
      try {
        apiRef.current.dispose();
      } catch (e) {
        console.warn("Error disposing Jitsi API:", e);
      }
      apiRef.current = null;
    }
    if (jitsiContainerRef.current) {
      jitsiContainerRef.current.innerHTML = '';
    }
  }, []);

  // Retry connection
  const retryConnection = useCallback(() => {
    console.log("Retrying connection...");
    cleanup();
    setError(null);
    setLoadingState("checking-permissions");
    setPermissionStatus(null);
    setInitKey(prev => prev + 1);
  }, [cleanup]);

  // Initialize Jitsi
  useEffect(() => {
    mountedRef.current = true;
    let timeoutId: NodeJS.Timeout;

    const initialize = async () => {
      try {
        // Step 1: Check media permissions
        setLoadingState("checking-permissions");
        console.log("Checking media permissions...");
        
        const permissions = await checkMediaPermissions();
        setPermissionStatus(permissions);
        
        if (!permissions.audio && !permissions.video) {
          throw new Error("Camera and microphone access is required. Please allow access and try again.");
        }
        
        if (!mountedRef.current) return;
        console.log("Permissions granted:", permissions);

        // Step 2: Load Jitsi API
        setLoadingState("loading-api");
        console.log("Loading Jitsi API...");
        
        await loadJitsiAPI();
        
        if (!mountedRef.current) return;
        console.log("Jitsi API loaded successfully");

        // Step 3: Wait for container to be ready
        if (!jitsiContainerRef.current) {
          throw new Error("Video container not ready");
        }

        // Clear any existing content
        jitsiContainerRef.current.innerHTML = '';

        // Step 4: Create Jitsi meeting
        setLoadingState("connecting");
        console.log("Creating Jitsi meeting for room:", roomName);

        // Set a timeout for connection
        timeoutId = setTimeout(() => {
          if (mountedRef.current && loadingState === "connecting") {
            console.warn("Connection timeout reached");
            setError("Connection is taking longer than expected. Please check your internet connection.");
          }
        }, 30000);

        const api = new window.JitsiMeetExternalAPI("meet.jit.si", {
          roomName: roomName,
          parentNode: jitsiContainerRef.current,
          width: "100%",
          height: "100%",
          userInfo: {
            displayName: displayName || "Guest",
            email: email || "",
          },
          configOverwrite: {
            // CRITICAL: Disable all authentication and lobby features
            enableLobby: false,
            lobbyEnabled: false,
            requireDisplayName: false,
            enableInsecureRoomNameWarning: false,
            
            // Allow guests without authentication
            enableUserRolesBasedOnToken: false,
            enableFeaturesBasedOnToken: false,
            
            // Disable security features that block guests
            securityUi: {
              hideLobbyButton: true,
              disableLobbyPassword: true,
            },
            
            // Room settings - no password, no auth
            roomPasswordNumberOfDigits: 0,
            
            // Startup settings
            startWithAudioMuted: !isHost,
            startWithVideoMuted: !isHost && !permissions.video,
            
            // Disable prejoin to connect faster
            prejoinPageEnabled: false,
            prejoinConfig: { enabled: false },
            
            // Connection optimization
            enableWelcomePage: false,
            enableClosePage: false,
            disableDeepLinking: true,
            disableInviteFunctions: true,
            
            // Hide subject/timer
            hideConferenceSubject: false,
            hideConferenceTimer: false,
            
            // Moderator settings - host gets moderator role
            startAudioMuted: isHost ? 0 : 10,
            startVideoMuted: isHost ? 0 : 10,
            
            // P2P settings for better WebRTC
            p2p: {
              enabled: true,
              preferH264: true,
              disableH264: false,
              useStunTurn: true,
            },
            
            // Recording (host only)
            fileRecordingsEnabled: isHost,
            liveStreamingEnabled: isHost,
            
            // Toolbar buttons
            toolbarButtons: [
              'camera',
              'chat',
              'closedcaptions',
              'desktop',
              'fullscreen',
              'hangup',
              'microphone',
              'participants-pane',
              'raisehand',
              'select-background',
              'settings',
              'shareaudio',
              'sharedvideo',
              'shortcuts',
              'tileview',
              'toggle-camera',
              'videoquality',
              'whiteboard',
              ...(isHost ? ['recording', 'mute-everyone', 'mute-video-everyone'] : []),
            ],
            
            // Whiteboard
            whiteboard: {
              enabled: true,
              collabServerBaseUrl: 'https://excalidraw-backend.jitsi.net',
            },
            
            // Reactions
            disableReactions: false,
            disablePolls: false,
            
            // Connection quality
            enableLayerSuspension: true,
            resolution: 720,
            constraints: {
              video: {
                height: { ideal: 720, max: 720, min: 180 },
                width: { ideal: 1280, max: 1280, min: 320 },
              },
            },
            
            // Disable moderation features that could block guests
            disableRemoteMute: !isHost,
            remoteVideoMenu: {
              disableKick: !isHost,
              disableGrantModerator: !isHost,
            },
            
            // Notifications
            notifications: [],
            disabledNotifications: ['lobby.notificationTitle'],
          },
          interfaceConfigOverwrite: {
            DISABLE_JOIN_LEAVE_NOTIFICATIONS: false,
            SHOW_JITSI_WATERMARK: false,
            SHOW_WATERMARK_FOR_GUESTS: false,
            SHOW_BRAND_WATERMARK: false,
            SHOW_POWERED_BY: false,
            SHOW_PROMOTIONAL_CLOSE_PAGE: false,
            MOBILE_APP_PROMO: false,
            DEFAULT_BACKGROUND: '#1a1a2e',
            TOOLBAR_ALWAYS_VISIBLE: false,
            FILM_STRIP_MAX_HEIGHT: 120,
            TILE_VIEW_MAX_COLUMNS: 5,
            VIDEO_QUALITY_LABEL_DISABLED: false,
            DISABLE_VIDEO_BACKGROUND: false,
            DISABLE_TRANSCRIPTION_SUBTITLES: false,
          },
        });

        apiRef.current = api;

        // Event listeners
        api.addListener("videoConferenceJoined", (data: any) => {
          console.log("Successfully joined conference:", data);
          clearTimeout(timeoutId);
          if (mountedRef.current) {
            setLoadingState("ready");
            setError(null);
            if (classTitle) {
              api.executeCommand('subject', classTitle);
            }
          }
        });

        api.addListener("videoConferenceLeft", () => {
          console.log("Left conference");
          onLeaveRef.current?.();
        });

        api.addListener("participantJoined", (participant: any) => {
          console.log("Participant joined:", participant);
          setParticipantCount(prev => prev + 1);
          onParticipantJoinedRef.current?.(participant);
        });

        api.addListener("participantLeft", (participant: any) => {
          console.log("Participant left:", participant);
          setParticipantCount(prev => Math.max(1, prev - 1));
          onParticipantLeftRef.current?.(participant);
        });

        api.addListener("readyToClose", () => {
          console.log("Ready to close");
          onLeaveRef.current?.();
        });

        api.addListener("recordingStatusChanged", (status: any) => {
          console.log("Recording status:", status);
          const isOn = status.on === true;
          setIsRecording(isOn);
          if (isOn) {
            onRecordingStartedRef.current?.();
          } else {
            onRecordingStoppedRef.current?.(status.link);
          }
        });

        api.addListener("errorOccurred", (error: any) => {
          console.error("Jitsi error:", error);
          // Don't show error for non-critical issues
          if (error.error?.name === 'conference.connectionError.membersOnly') {
            setError("This room requires authentication.");
          }
        });

        // Connection quality monitoring
        statsIntervalRef.current = setInterval(() => {
          if (apiRef.current && mountedRef.current) {
            try {
              apiRef.current.getParticipantsInfo().then((participants: any[]) => {
                if (mountedRef.current) {
                  setParticipantCount(Math.max(1, participants?.length || 1));
                }
              }).catch(() => {});
              
              // Try to get connection stats
              apiRef.current.executeCommand('getConnectionStats', (stats: any) => {
                if (stats && mountedRef.current) {
                  const quality = stats.connectionQuality || stats.quality || 100;
                  if (quality >= 80) setConnectionQuality("excellent");
                  else if (quality >= 60) setConnectionQuality("good");
                  else if (quality >= 40) setConnectionQuality("fair");
                  else if (quality > 0) setConnectionQuality("poor");
                  else setConnectionQuality("disconnected");
                }
              });
            } catch (e) {
              // Ignore stats errors
            }
          }
        }, 5000);

      } catch (err: any) {
        console.error("Initialization error:", err);
        if (mountedRef.current) {
          setError(err.message || "Failed to connect to video service");
          setLoadingState("error");
        }
      }
    };

    initialize();

    return () => {
      mountedRef.current = false;
      clearTimeout(timeoutId);
      cleanup();
    };
  }, [roomName, displayName, email, isHost, classTitle, initKey, cleanup]);

  // Handle leave
  const handleLeave = useCallback(() => {
    if (apiRef.current) {
      apiRef.current.executeCommand("hangup");
    } else {
      onLeaveRef.current?.();
    }
  }, []);

  // Toggle fullscreen
  const toggleFullscreen = useCallback(() => {
    const container = jitsiContainerRef.current?.parentElement;
    if (!container) return;

    if (!document.fullscreenElement) {
      container.requestFullscreen().catch(console.error);
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(console.error);
      setIsFullscreen(false);
    }
  }, []);

  // Listen for fullscreen changes
  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  // Error state
  if (error || loadingState === "error") {
    return (
      <Card className="w-full h-[600px] flex items-center justify-center">
        <CardContent className="text-center max-w-md">
          <div className="w-20 h-20 rounded-full bg-destructive/20 flex items-center justify-center mx-auto mb-4">
            <Video className="w-10 h-10 text-destructive" />
          </div>
          <h3 className="text-lg font-semibold mb-2">Connection Failed</h3>
          <p className="text-muted-foreground mb-6">{error || "Unable to connect to the video service."}</p>
          <div className="space-y-3">
            <Button onClick={retryConnection} size="lg" className="gap-2 w-full">
              <RefreshCw className="w-4 h-4" />
              Try Again
            </Button>
            <div className="text-xs text-muted-foreground">
              <p className="mb-2">Troubleshooting tips:</p>
              <ul className="text-left space-y-1">
                <li>• Ensure camera/microphone permissions are allowed</li>
                <li>• Check your internet connection</li>
                <li>• Try refreshing the page</li>
                <li>• Disable browser extensions that block media</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Loading state
  const isLoading = loadingState !== "ready";

  return (
    <div className={`relative bg-background rounded-lg overflow-hidden ${isFullscreen ? 'fixed inset-0 z-50' : 'w-full'}`}>
      {/* Header - only show when ready */}
      {!isLoading && (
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
            <ConnectionQualityIndicator quality={connectionQuality} />
            <Button size="sm" variant="ghost" className="text-white hover:bg-white/20" onClick={toggleFullscreen}>
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </Button>
            <Button size="sm" variant="destructive" onClick={handleLeave}>
              <PhoneOff className="w-4 h-4 mr-1" />Leave
            </Button>
          </div>
        </div>
      )}

      {/* Loading Overlay */}
      {isLoading && (
        <div className="absolute inset-0 z-20 bg-background flex flex-col items-center justify-center">
          <div className="relative mb-6">
            <div className="w-20 h-20 rounded-full bg-primary/20 flex items-center justify-center">
              {loadingState === "checking-permissions" ? (
                <div className="flex gap-2">
                  <Camera className="w-5 h-5 text-primary animate-pulse" />
                  <Mic className="w-5 h-5 text-primary animate-pulse" />
                </div>
              ) : (
                <Video className="w-10 h-10 text-primary animate-pulse" />
              )}
            </div>
            <div className="absolute inset-0 rounded-full border-4 border-primary/30 animate-ping" />
          </div>
          
          <p className="text-lg font-medium mb-1">
            {loadingState === "checking-permissions" && "Checking permissions..."}
            {loadingState === "loading-api" && "Loading video service..."}
            {loadingState === "connecting" && (isVideoCall ? "Connecting call..." : "Joining live class...")}
          </p>
          
          <p className="text-sm text-muted-foreground mb-4">
            {loadingState === "checking-permissions" && "Please allow camera and microphone access"}
            {loadingState === "loading-api" && "Preparing video conferencing..."}
            {loadingState === "connecting" && "Almost there, setting up your session..."}
          </p>

          {permissionStatus && (
            <div className="flex items-center gap-4 mb-4">
              <div className={`flex items-center gap-1 text-sm ${permissionStatus.audio ? "text-green-500" : "text-red-500"}`}>
                <Mic className="w-4 h-4" />
                {permissionStatus.audio ? "Microphone ready" : "No microphone"}
              </div>
              <div className={`flex items-center gap-1 text-sm ${permissionStatus.video ? "text-green-500" : "text-yellow-500"}`}>
                <Camera className="w-4 h-4" />
                {permissionStatus.video ? "Camera ready" : "No camera"}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: "0ms" }} />
            <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: "150ms" }} />
            <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: "300ms" }} />
          </div>

          {loadingState === "connecting" && (
            <div className="mt-8 text-center">
              <p className="text-sm text-muted-foreground mb-3">Taking too long?</p>
              <Button onClick={retryConnection} variant="outline" size="sm" className="gap-2">
                <RefreshCw className="w-4 h-4" />Retry Connection
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Jitsi Container - Must be in DOM for API to attach */}
      <div 
        ref={jitsiContainerRef} 
        id={`jitsi-container-${initKey}`}
        className={`w-full ${isFullscreen ? 'h-screen' : 'h-[600px] md:h-[700px]'}`}
        style={{ visibility: isLoading ? 'hidden' : 'visible' }}
      />
    </div>
  );
};

export { JitsiMeeting, generateSecureRoomName };
