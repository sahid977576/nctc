import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  MonitorUp,
  MonitorOff,
  MessageSquare,
  Hand,
  PhoneOff,
  Maximize2,
  Minimize2,
  Users,
  VolumeX,
  Copy,
  Check,
  Circle,
  Pause,
  Play,
  Square,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";

export interface MeetingControlsProps {
  audioEnabled: boolean;
  videoEnabled: boolean;
  isScreenSharing: boolean;
  handRaised: boolean;
  isHost: boolean;
  isFullscreen: boolean;
  isChatOpen: boolean;
  isParticipantListOpen?: boolean;
  participantCount: number;
  roomId: string;
  // Recording props
  isRecording?: boolean;
  isRecordingPaused?: boolean;
  recordingDuration?: string;
  onStartRecording?: () => void;
  onPauseRecording?: () => void;
  onResumeRecording?: () => void;
  onStopRecording?: () => void;
  // Other callbacks
  onToggleAudio: () => void;
  onToggleVideo: () => void;
  onToggleScreenShare: () => void;
  onToggleHandRaised: () => void;
  onToggleChat: () => void;
  onToggleParticipants?: () => void;
  onToggleFullscreen: () => void;
  onMuteAll: () => void;
  onLeave: () => void;
}

const MeetingControls = ({
  audioEnabled,
  videoEnabled,
  isScreenSharing,
  handRaised,
  isHost,
  isFullscreen,
  isChatOpen,
  isParticipantListOpen = false,
  participantCount,
  roomId,
  isRecording = false,
  isRecordingPaused = false,
  recordingDuration = "00:00",
  onStartRecording,
  onPauseRecording,
  onResumeRecording,
  onStopRecording,
  onToggleAudio,
  onToggleVideo,
  onToggleScreenShare,
  onToggleHandRaised,
  onToggleChat,
  onToggleParticipants,
  onToggleFullscreen,
  onMuteAll,
  onLeave,
}: MeetingControlsProps) => {
  const [copied, setCopied] = useState(false);

  const handleCopyRoomId = () => {
    navigator.clipboard.writeText(roomId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <TooltipProvider>
      <div className="flex items-center justify-between px-4 py-3 bg-background/95 backdrop-blur border-t">
        {/* Left: Room info */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-muted px-3 py-1.5 rounded-lg">
            <span className="text-sm font-medium">Room: {roomId}</span>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={handleCopyRoomId}
            >
              {copied ? (
                <Check className="h-3 w-3 text-primary" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
            </Button>
          </div>
          <div className="flex items-center gap-1 text-muted-foreground">
            <Users className="h-4 w-4" />
            <span className="text-sm">{participantCount}</span>
          </div>
        </div>

        {/* Center: Main controls */}
        <div className="flex items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={audioEnabled ? "outline" : "destructive"}
                size="icon"
                className="rounded-full h-12 w-12"
                onClick={onToggleAudio}
              >
                {audioEnabled ? (
                  <Mic className="h-5 w-5" />
                ) : (
                  <MicOff className="h-5 w-5" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {audioEnabled ? "Mute" : "Unmute"}
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={videoEnabled ? "outline" : "destructive"}
                size="icon"
                className="rounded-full h-12 w-12"
                onClick={onToggleVideo}
              >
                {videoEnabled ? (
                  <Video className="h-5 w-5" />
                ) : (
                  <VideoOff className="h-5 w-5" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {videoEnabled ? "Stop Video" : "Start Video"}
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={isScreenSharing ? "default" : "outline"}
                size="icon"
                className="rounded-full h-12 w-12"
                onClick={onToggleScreenShare}
              >
                {isScreenSharing ? (
                  <MonitorOff className="h-5 w-5" />
                ) : (
                  <MonitorUp className="h-5 w-5" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {isScreenSharing ? "Stop Sharing" : "Share Screen"}
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={handRaised ? "default" : "outline"}
                size="icon"
                className={cn(
                  "rounded-full h-12 w-12",
                  handRaised && "bg-accent hover:bg-accent/90 text-accent-foreground"
                )}
                onClick={onToggleHandRaised}
              >
                <Hand className="h-5 w-5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {handRaised ? "Lower Hand" : "Raise Hand"}
            </TooltipContent>
          </Tooltip>

          {onToggleParticipants && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={isParticipantListOpen ? "default" : "outline"}
                  size="icon"
                  className="rounded-full h-12 w-12"
                  onClick={onToggleParticipants}
                >
                  <Users className="h-5 w-5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Participants ({participantCount})</TooltipContent>
            </Tooltip>
          )}

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={isChatOpen ? "default" : "outline"}
                size="icon"
                className="rounded-full h-12 w-12"
                onClick={onToggleChat}
              >
                <MessageSquare className="h-5 w-5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Chat</TooltipContent>
          </Tooltip>

          {/* Recording controls - host only */}
          {isHost && onStartRecording && (
            <>
              {!isRecording ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="outline"
                      size="icon"
                      className="rounded-full h-12 w-12"
                      onClick={onStartRecording}
                    >
                      <Circle className="h-5 w-5 text-destructive fill-destructive" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Start Recording</TooltipContent>
                </Tooltip>
              ) : (
                <div className="flex items-center gap-2">
                  <Badge variant="destructive" className="flex items-center gap-1 animate-pulse">
                    <Circle className="h-2 w-2 fill-current" />
                    {recordingDuration}
                  </Badge>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="outline"
                        size="icon"
                        className="rounded-full h-10 w-10"
                        onClick={isRecordingPaused ? onResumeRecording : onPauseRecording}
                      >
                        {isRecordingPaused ? (
                          <Play className="h-4 w-4" />
                        ) : (
                          <Pause className="h-4 w-4" />
                        )}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{isRecordingPaused ? "Resume" : "Pause"}</TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="destructive"
                        size="icon"
                        className="rounded-full h-10 w-10"
                        onClick={onStopRecording}
                      >
                        <Square className="h-4 w-4 fill-current" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Stop Recording</TooltipContent>
                  </Tooltip>
                </div>
              )}
            </>
          )}

          {isHost && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="rounded-full h-12 w-12"
                  onClick={onMuteAll}
                >
                  <VolumeX className="h-5 w-5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Mute All</TooltipContent>
            </Tooltip>
          )}

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="destructive"
                size="icon"
                className="rounded-full h-12 w-12"
                onClick={onLeave}
              >
                <PhoneOff className="h-5 w-5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Leave</TooltipContent>
          </Tooltip>
        </div>

        {/* Right: Secondary controls */}
        <div className="flex items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={onToggleFullscreen}
              >
                {isFullscreen ? (
                  <Minimize2 className="h-5 w-5" />
                ) : (
                  <Maximize2 className="h-5 w-5" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    </TooltipProvider>
  );
};

export default MeetingControls;
