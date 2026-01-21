import { useRef, useEffect, useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Mic, MicOff, Video, VideoOff, Hand, User, Wifi, WifiLow, WifiOff, PenTool } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Participant } from "@/hooks/useWebRTC";
import ScreenAnnotationOverlay, { AnnotationAction } from "./ScreenAnnotationOverlay";

export type ConnectionQuality = "good" | "medium" | "poor" | "disconnected";

interface VideoTileProps {
  stream: MediaStream | null;
  displayName: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  isLocal?: boolean;
  isHost?: boolean;
  isSpeaking?: boolean;
  handRaised?: boolean;
  connectionQuality?: ConnectionQuality;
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
  isSpeaking = false,
  handRaised = false,
  connectionQuality = "good",
}: VideoTileProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  const hasVideo = videoEnabled && stream && stream.getVideoTracks().length > 0;

  return (
    <div
      className={cn(
        "relative rounded-lg overflow-hidden bg-muted aspect-video transition-all",
        isSpeaking && "ring-2 ring-primary",
        isLocal && "ring-1 ring-primary/50"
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
          <div className="w-20 h-20 rounded-full bg-primary/20 flex items-center justify-center">
            <User className="w-10 h-10 text-primary" />
          </div>
        </div>
      )}

      {/* Connection quality indicator (top right) */}
      {!isLocal && (
        <div className="absolute top-2 right-2">
          <ConnectionIndicator quality={connectionQuality} />
        </div>
      )}

      {/* Overlay with name and status */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-background/90 to-transparent p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-foreground text-sm font-medium truncate max-w-[120px]">
              {displayName}
              {isLocal && " (You)"}
            </span>
            {isHost && (
              <span className="px-1.5 py-0.5 bg-primary text-primary-foreground text-xs rounded">
                Host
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
  localAudioEnabled: boolean;
  localVideoEnabled: boolean;
  isLocalHost?: boolean;
  localHandRaised?: boolean;
  screenShareStream?: MediaStream | null;
  onAnnotationAction?: (action: AnnotationAction) => void;
  remoteAnnotations?: AnnotationAction[];
}

const VideoGrid = ({
  localStream,
  participants,
  localDisplayName,
  localAudioEnabled,
  localVideoEnabled,
  isLocalHost = false,
  localHandRaised = false,
  screenShareStream,
  onAnnotationAction,
  remoteAnnotations = [],
}: VideoGridProps) => {
  const [isAnnotationEnabled, setIsAnnotationEnabled] = useState(false);
  const totalParticipants = participants.length + 1; // Include local user

  const toggleAnnotation = useCallback(() => {
    setIsAnnotationEnabled((prev) => !prev);
  }, []);

  // Calculate grid layout
  const getGridClass = () => {
    if (screenShareStream) {
      return "grid-cols-1 lg:grid-cols-4"; // Screen share takes priority
    }
    if (totalParticipants === 1) return "grid-cols-1 max-w-2xl mx-auto";
    if (totalParticipants === 2) return "grid-cols-1 md:grid-cols-2";
    if (totalParticipants <= 4) return "grid-cols-2";
    if (totalParticipants <= 6) return "grid-cols-2 md:grid-cols-3";
    return "grid-cols-2 md:grid-cols-3 lg:grid-cols-4";
  };

  return (
    <TooltipProvider>
      <div className="w-full h-full p-4 overflow-auto">
        {screenShareStream && (
          <div className="mb-4">
            <div className="relative rounded-lg overflow-hidden bg-muted aspect-video max-h-[60vh]">
              <video
                autoPlay
                playsInline
                muted
                ref={(el) => {
                  if (el) el.srcObject = screenShareStream;
                }}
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
                <div className="bg-background/80 px-2 py-1 rounded text-foreground text-sm">
                  Screen Share
                </div>
                
                {/* Annotation toggle button */}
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
          </div>
        )}
      
      <div className={cn("grid gap-4", getGridClass())}>
        {/* Local video tile */}
        <VideoTile
          stream={localStream}
          displayName={localDisplayName}
          audioEnabled={localAudioEnabled}
          videoEnabled={localVideoEnabled}
          isLocal={true}
          isHost={isLocalHost}
          handRaised={localHandRaised}
        />

        {/* Remote participants */}
        {participants.map((participant) => (
          <VideoTile
            key={participant.peerId}
            stream={participant.stream}
            displayName={participant.displayName}
            audioEnabled={participant.audioEnabled}
            videoEnabled={participant.videoEnabled}
            isHost={participant.peerId.includes("-host")}
            connectionQuality={participant.connectionQuality}
          />
        ))}
      </div>
      </div>
    </TooltipProvider>
  );
};

export default VideoGrid;
