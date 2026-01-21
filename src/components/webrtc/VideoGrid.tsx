import { useRef, useEffect, useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Mic, MicOff, Video, VideoOff, Hand, User, Wifi, WifiLow, WifiOff, PenTool, Pin, PictureInPicture2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Participant, PinnedState } from "@/hooks/useWebRTC";
import { useActiveSpeaker } from "@/hooks/useActiveSpeaker";
import { usePictureInPicture } from "@/hooks/usePictureInPicture";
import ScreenAnnotationOverlay, { AnnotationAction } from "./ScreenAnnotationOverlay";

export type ConnectionQuality = "good" | "medium" | "poor" | "disconnected";

interface VideoTileProps {
  stream: MediaStream | null;
  displayName: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  isLocal?: boolean;
  isHost?: boolean;
  role?: "host" | "cohost" | "participant";
  isSpeaking?: boolean;
  isActiveSpeaker?: boolean;
  handRaised?: boolean;
  connectionQuality?: ConnectionQuality;
  isPinned?: boolean;
  onPin?: () => void;
  size?: "normal" | "large" | "small";
  onRequestPip?: (video: HTMLVideoElement) => void;
  isPipActive?: boolean;
}

const ConnectionIndicator = ({ quality }: { quality?: ConnectionQuality }) => {
  const getConfig = () => {
    switch (quality) {
      case "good":
        return { icon: Wifi, color: "text-emerald-500 dark:text-emerald-400", label: "Good" };
      case "medium":
        return { icon: WifiLow, color: "text-amber-500 dark:text-amber-400", label: "Fair" };
      case "poor":
        return { icon: WifiLow, color: "text-orange-500 dark:text-orange-400", label: "Poor" };
      case "disconnected":
        return { icon: WifiOff, color: "text-destructive", label: "Disconnected" };
      default:
        return { icon: Wifi, color: "text-muted-foreground", label: "Unknown" };
    }
  };

  const { icon: Icon, color } = getConfig();

  return (
    <div className={cn("p-1 rounded-full bg-background/60", color)}>
      <Icon className="w-3 h-3" />
    </div>
  );
};

const VideoTile = ({
  stream,
  displayName,
  audioEnabled,
  videoEnabled,
  isLocal = false,
  isHost = false,
  role,
  isSpeaking = false,
  isActiveSpeaker = false,
  handRaised = false,
  connectionQuality = "good",
  isPinned = false,
  onPin,
  size = "normal",
  onRequestPip,
  isPipActive = false,
}: VideoTileProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  const hasVideo = videoEnabled && stream && stream.getVideoTracks().length > 0;

  const sizeClasses = {
    small: "min-h-[100px]",
    normal: "aspect-video",
    large: "aspect-video min-h-[300px] lg:min-h-[400px]",
  };

  const handlePipClick = () => {
    if (videoRef.current && onRequestPip) {
      onRequestPip(videoRef.current);
    }
  };

  return (
    <div
      className={cn(
        "relative rounded-lg overflow-hidden bg-muted transition-all duration-300",
        sizeClasses[size],
        isActiveSpeaker && "ring-4 ring-primary shadow-lg shadow-primary/20",
        isSpeaking && !isActiveSpeaker && "ring-2 ring-primary/50",
        isLocal && !isActiveSpeaker && !isSpeaking && "ring-1 ring-primary/30",
        isPinned && "ring-2 ring-accent",
        isPipActive && "ring-2 ring-accent"
      )}
    >
      {hasVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-muted">
          <div className={cn(
            "rounded-full bg-primary/20 flex items-center justify-center",
            size === "large" ? "w-24 h-24" : "w-16 h-16"
          )}>
            <User className={cn(
              "text-primary",
              size === "large" ? "w-12 h-12" : "w-8 h-8"
            )} />
          </div>
        </div>
      )}

      {/* Active speaker indicator */}
      {isActiveSpeaker && (
        <div className="absolute top-2 left-2 flex items-center gap-1 bg-primary text-primary-foreground px-2 py-1 rounded-full text-xs font-medium animate-pulse">
          <Mic className="w-3 h-3" />
          Speaking
        </div>
      )}

      {/* Connection quality indicator and controls (top right) */}
      <div className="absolute top-2 right-2 flex items-center gap-1">
        {!isLocal && <ConnectionIndicator quality={connectionQuality} />}
        {hasVideo && onRequestPip && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className={cn(
                  "h-6 w-6 bg-background/60 hover:bg-background/80",
                  isPipActive && "text-accent-foreground bg-accent"
                )}
                onClick={handlePipClick}
              >
                <PictureInPicture2 className="w-3 h-3" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Picture-in-Picture</TooltipContent>
          </Tooltip>
        )}
        {onPin && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className={cn(
                  "h-6 w-6 bg-background/60 hover:bg-background/80",
                  isPinned && "text-accent-foreground bg-accent"
                )}
                onClick={onPin}
              >
                <Pin className="w-3 h-3" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{isPinned ? "Unpin" : "Pin"}</TooltipContent>
          </Tooltip>
        )}
      </div>

      {/* Overlay with name and status */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-background/90 to-transparent p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={cn(
              "text-foreground font-medium truncate",
              size === "large" ? "text-base max-w-[200px]" : "text-sm max-w-[120px]"
            )}>
              {displayName}
              {isLocal && " (You)"}
            </span>
            {(role === "host" || isHost) && (
              <span className="px-1.5 py-0.5 bg-primary text-primary-foreground text-xs rounded">
                Host
              </span>
            )}
            {role === "cohost" && (
              <span className="px-1.5 py-0.5 bg-accent text-accent-foreground text-xs rounded">
                Co-Host
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {handRaised && (
              <div className="p-1 rounded-full bg-accent animate-bounce">
                <Hand className="w-3 h-3 text-accent-foreground" />
              </div>
            )}
            <div
              className={cn(
                "p-1 rounded-full",
                audioEnabled ? "bg-primary/80" : "bg-destructive/80"
              )}
            >
              {audioEnabled ? (
                <Mic className="w-3 h-3 text-primary-foreground" />
              ) : (
                <MicOff className="w-3 h-3 text-destructive-foreground" />
              )}
            </div>
            <div
              className={cn(
                "p-1 rounded-full",
                videoEnabled ? "bg-primary/80" : "bg-destructive/80"
              )}
            >
              {videoEnabled ? (
                <Video className="w-3 h-3 text-primary-foreground" />
              ) : (
                <VideoOff className="w-3 h-3 text-destructive-foreground" />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface VideoGridProps {
  localStream: MediaStream | null;
  participants: Participant[];
  localDisplayName: string;
  localPeerId?: string | null;
  localAudioEnabled: boolean;
  localVideoEnabled: boolean;
  isLocalHost?: boolean;
  localRole?: "host" | "cohost" | "participant";
  localHandRaised?: boolean;
  screenShareStream?: MediaStream | null;
  isLocalScreenShare?: boolean; // True if this user is sharing their screen
  onAnnotationAction?: (action: AnnotationAction) => void;
  remoteAnnotations?: AnnotationAction[];
  syncedPinnedState?: PinnedState | null;
  onBroadcastPin?: (peerId: string | null) => void;
}

const VideoGrid = ({
  localStream,
  participants,
  localDisplayName,
  localPeerId,
  localAudioEnabled,
  localVideoEnabled,
  isLocalHost = false,
  localRole = "participant",
  localHandRaised = false,
  screenShareStream,
  isLocalScreenShare = false,
  onAnnotationAction,
  remoteAnnotations = [],
  syncedPinnedState,
  onBroadcastPin,
}: VideoGridProps) => {
  const [isAnnotationEnabled, setIsAnnotationEnabled] = useState(false);
  const [localPinnedPeerId, setLocalPinnedPeerId] = useState<string | null>(null);
  const [isLandscape, setIsLandscape] = useState(false);
  const screenShareVideoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const totalParticipants = participants.length + 1;

  // Picture-in-Picture hook
  const { isPipSupported, isPipActive, togglePip } = usePictureInPicture();

  // Active speaker detection
  const { activeSpeakerId, isSpeaking } = useActiveSpeaker({
    localStream,
    localPeerId: localPeerId || "local",
    participants: participants.map(p => ({ peerId: p.peerId, stream: p.stream })),
    threshold: 15,
    debounceMs: 500,
  });

  // Handle PiP request
  const handleRequestPip = useCallback((videoElement: HTMLVideoElement) => {
    if (isPipSupported) {
      togglePip(videoElement);
    }
  }, [isPipSupported, togglePip]);

  // Detect landscape orientation
  useEffect(() => {
    const checkOrientation = () => {
      setIsLandscape(window.innerWidth > window.innerHeight);
    };
    
    checkOrientation();
    window.addEventListener("resize", checkOrientation);
    window.addEventListener("orientationchange", checkOrientation);
    
    return () => {
      window.removeEventListener("resize", checkOrientation);
      window.removeEventListener("orientationchange", checkOrientation);
    };
  }, []);

  // Set screen share video srcObject with audio handling
  useEffect(() => {
    if (screenShareVideoRef.current && screenShareStream) {
      screenShareVideoRef.current.srcObject = screenShareStream;
      
      // CRITICAL: Mute for local screen sharer to prevent echo
      // The host hears system audio directly, so we must mute the video element
      // Remote viewers should hear the audio
      if (isLocalScreenShare) {
        screenShareVideoRef.current.muted = true;
        screenShareVideoRef.current.volume = 0;
      } else {
        // Remote viewer - play the audio
        screenShareVideoRef.current.muted = false;
        screenShareVideoRef.current.volume = 1;
        // Force play in case autoplay was blocked
        screenShareVideoRef.current.play().catch(err => {
          console.warn("Screen share autoplay blocked:", err);
        });
      }
    }
  }, [screenShareStream, isLocalScreenShare]);

  const toggleAnnotation = useCallback(() => {
    setIsAnnotationEnabled((prev) => !prev);
  }, []);

  // Use synced pinned state from host, fallback to local state
  const pinnedPeerId = syncedPinnedState?.peerId ?? localPinnedPeerId;

  const handlePin = useCallback((peerId: string) => {
    const newPinnedId = pinnedPeerId === peerId ? null : peerId;
    
    // If host and broadcast function available, sync to all participants
    if (isLocalHost && onBroadcastPin) {
      onBroadcastPin(newPinnedId);
    } else {
      // Non-host: only update local state
      setLocalPinnedPeerId(newPinnedId);
    }
  }, [pinnedPeerId, isLocalHost, onBroadcastPin]);

  // Auto-pin screen share
  const hasScreenShare = !!screenShareStream;

  // Determine featured participant (pinned or active speaker)
  const featuredPeerId = pinnedPeerId || (hasScreenShare ? null : activeSpeakerId);
  const featuredParticipant = featuredPeerId 
    ? participants.find(p => p.peerId === featuredPeerId)
    : null;
  const isLocalFeatured = featuredPeerId === (localPeerId || "local");

  // Calculate grid layout
  const getGridClass = () => {
    // If we have a featured view (screen share, pinned, or active speaker in landscape)
    if (hasScreenShare || (isLandscape && featuredPeerId && totalParticipants > 2)) {
      return "grid-cols-1"; // Thumbnails will be in sidebar
    }
    
    if (totalParticipants === 1) return "grid-cols-1 max-w-2xl mx-auto";
    if (totalParticipants === 2) return "grid-cols-1 md:grid-cols-2";
    if (totalParticipants <= 4) return "grid-cols-2";
    if (totalParticipants <= 6) return "grid-cols-2 md:grid-cols-3";
    return "grid-cols-2 md:grid-cols-3 lg:grid-cols-4";
  };

  // Thumbnail grid class for sidebar view
  const getThumbnailGridClass = () => {
    if (totalParticipants <= 4) return "grid-cols-1";
    return "grid-cols-2";
  };

  // Show featured layout when screen sharing or in landscape with active speaker
  const showFeaturedLayout = hasScreenShare || (isLandscape && featuredPeerId && totalParticipants > 2);

  return (
    <TooltipProvider>
      <div 
        ref={containerRef}
        className={cn(
          "w-full h-full p-4 overflow-auto",
          showFeaturedLayout && isLandscape && "flex gap-4"
        )}
      >
        {/* Featured/Screen share area */}
        {showFeaturedLayout && (
          <div className={cn(
            "flex-1",
            !isLandscape && "mb-4"
          )}>
            {hasScreenShare ? (
              <div className="relative rounded-lg overflow-hidden bg-muted aspect-video max-h-[70vh]">
                <video
                  ref={screenShareVideoRef}
                  autoPlay
                  playsInline
                  muted={false}
                  className="w-full h-full object-contain"
                />
                
                {/* Annotation overlay */}
                <ScreenAnnotationOverlay
                  isEnabled={isAnnotationEnabled}
                  onToggle={toggleAnnotation}
                  onAnnotationAction={onAnnotationAction}
                  remoteAnnotations={remoteAnnotations}
                />
                
                {/* Bottom controls */}
                <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between">
                  <div className="bg-background/80 px-3 py-1.5 rounded-full text-foreground text-sm flex items-center gap-2">
                    <Pin className="h-3 w-3" />
                    Screen Share
                  </div>
                  
                  {!isAnnotationEnabled && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="secondary"
                          size="sm"
                          className="gap-2"
                          onClick={toggleAnnotation}
                        >
                          <PenTool className="h-4 w-4" />
                          Annotate
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Draw on screen share</TooltipContent>
                    </Tooltip>
                  )}
                </div>
              </div>
            ) : featuredParticipant ? (
              <VideoTile
                stream={featuredParticipant.stream}
                displayName={featuredParticipant.displayName}
                audioEnabled={featuredParticipant.audioEnabled}
                videoEnabled={featuredParticipant.videoEnabled}
                isHost={featuredParticipant.role === "host" || featuredParticipant.peerId.includes("-host")}
                role={featuredParticipant.role}
                isSpeaking={isSpeaking(featuredParticipant.peerId)}
                isActiveSpeaker={activeSpeakerId === featuredParticipant.peerId}
                connectionQuality={featuredParticipant.connectionQuality}
                isPinned={pinnedPeerId === featuredParticipant.peerId}
                onPin={() => handlePin(featuredParticipant.peerId)}
                size="large"
              />
            ) : isLocalFeatured ? (
              <VideoTile
                stream={localStream}
                displayName={localDisplayName}
                audioEnabled={localAudioEnabled}
                videoEnabled={localVideoEnabled}
                isLocal={true}
                isHost={isLocalHost || localRole === "host"}
                role={localRole}
                handRaised={localHandRaised}
                isSpeaking={isSpeaking(localPeerId || "local")}
                isActiveSpeaker={activeSpeakerId === (localPeerId || "local")}
                isPinned={pinnedPeerId === (localPeerId || "local")}
                onPin={() => handlePin(localPeerId || "local")}
                size="large"
              />
            ) : null}
          </div>
        )}

        {/* Thumbnail sidebar or regular grid */}
        <div className={cn(
          showFeaturedLayout 
            ? isLandscape 
              ? "w-48 lg:w-64 flex-shrink-0 space-y-2 overflow-y-auto max-h-full" 
              : "w-full"
            : "w-full"
        )}>
          <div className={cn(
            "grid gap-2",
            showFeaturedLayout ? getThumbnailGridClass() : getGridClass()
          )}>
            {/* Local video tile */}
            {!(showFeaturedLayout && isLocalFeatured) && (
              <VideoTile
                stream={localStream}
                displayName={localDisplayName}
                audioEnabled={localAudioEnabled}
                videoEnabled={localVideoEnabled}
                isLocal={true}
                isHost={isLocalHost || localRole === "host"}
                role={localRole}
                handRaised={localHandRaised}
                isSpeaking={isSpeaking(localPeerId || "local")}
                isActiveSpeaker={activeSpeakerId === (localPeerId || "local")}
                isPinned={pinnedPeerId === (localPeerId || "local")}
                onPin={() => handlePin(localPeerId || "local")}
                onRequestPip={isPipSupported ? handleRequestPip : undefined}
                isPipActive={isPipActive}
                size={showFeaturedLayout ? "small" : "normal"}
              />
            )}

            {/* Remote participants */}
            {participants
              .filter(p => !(showFeaturedLayout && featuredPeerId === p.peerId))
              .map((participant) => (
                <VideoTile
                  key={participant.peerId}
                  stream={participant.stream}
                  displayName={participant.displayName}
                  audioEnabled={participant.audioEnabled}
                  videoEnabled={participant.videoEnabled}
                  isHost={participant.role === "host" || participant.peerId.includes("-host")}
                  role={participant.role}
                  isSpeaking={isSpeaking(participant.peerId)}
                  isActiveSpeaker={activeSpeakerId === participant.peerId}
                  connectionQuality={participant.connectionQuality}
                  isPinned={pinnedPeerId === participant.peerId}
                  onPin={() => handlePin(participant.peerId)}
                  onRequestPip={isPipSupported ? handleRequestPip : undefined}
                  isPipActive={isPipActive}
                  size={showFeaturedLayout ? "small" : "normal"}
                />
              ))}
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
};

export default VideoGrid;
