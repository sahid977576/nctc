import { useState } from "react";
import { X, Mic, MicOff, Video, VideoOff, Hand, Wifi, WifiOff, WifiLow, Crown, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

export interface ParticipantInfo {
  peerId: string;
  displayName: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  isHost?: boolean;
  handRaised?: boolean;
  connectionQuality?: "good" | "medium" | "poor" | "disconnected";
}

interface ParticipantListSidebarProps {
  participants: ParticipantInfo[];
  localParticipant: ParticipantInfo;
  onClose: () => void;
  onMuteParticipant?: (peerId: string) => void;
  isHost?: boolean;
}

const ConnectionQualityIcon = ({ quality }: { quality?: "good" | "medium" | "poor" | "disconnected" }) => {
  switch (quality) {
    case "good":
      return <Wifi className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />;
    case "medium":
      return <WifiLow className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />;
    case "poor":
      return <WifiLow className="w-3.5 h-3.5 text-orange-500 dark:text-orange-400" />;
    case "disconnected":
      return <WifiOff className="w-3.5 h-3.5 text-destructive" />;
    default:
      return <Wifi className="w-3.5 h-3.5 text-muted-foreground" />;
  }
};

const ParticipantRow = ({
  participant,
  isLocal = false,
  isHost = false,
}: {
  participant: ParticipantInfo;
  isLocal?: boolean;
  isHost?: boolean;
}) => {
  return (
    <div
      className={cn(
        "flex items-center gap-3 p-2.5 rounded-lg transition-colors",
        isLocal ? "bg-primary/5 border border-primary/10" : "hover:bg-muted/50"
      )}
    >
      {/* Avatar */}
      <div className="relative flex-shrink-0">
        <div className="w-9 h-9 rounded-full bg-muted flex items-center justify-center">
          <User className="w-4 h-4 text-muted-foreground" />
        </div>
        {participant.isHost && (
          <div className="absolute -top-1 -right-1 bg-primary rounded-full p-0.5">
            <Crown className="w-2.5 h-2.5 text-primary-foreground" />
          </div>
        )}
      </div>

      {/* Name and status */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="font-medium text-sm truncate">
            {participant.displayName}
          </span>
          {isLocal && (
            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4">
              You
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-1.5 mt-0.5">
          {participant.isHost && (
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4">
              Host
            </Badge>
          )}
          {participant.handRaised && (
            <Badge className="bg-accent text-accent-foreground text-[10px] px-1.5 py-0 h-4 flex items-center gap-0.5">
              <Hand className="w-2.5 h-2.5" />
              Hand
            </Badge>
          )}
        </div>
      </div>

      {/* Status icons */}
      <div className="flex items-center gap-1.5 flex-shrink-0">
        <ConnectionQualityIcon quality={participant.connectionQuality} />
        <div
          className={cn(
            "p-1 rounded",
            participant.audioEnabled ? "text-foreground" : "text-muted-foreground/50"
          )}
        >
          {participant.audioEnabled ? (
            <Mic className="w-3.5 h-3.5" />
          ) : (
            <MicOff className="w-3.5 h-3.5" />
          )}
        </div>
        <div
          className={cn(
            "p-1 rounded",
            participant.videoEnabled ? "text-foreground" : "text-muted-foreground/50"
          )}
        >
          {participant.videoEnabled ? (
            <Video className="w-3.5 h-3.5" />
          ) : (
            <VideoOff className="w-3.5 h-3.5" />
          )}
        </div>
      </div>
    </div>
  );
};

const ParticipantListSidebar = ({
  participants,
  localParticipant,
  onClose,
  isHost = false,
}: ParticipantListSidebarProps) => {
  const totalCount = participants.length + 1; // +1 for local participant

  return (
    <div className="flex flex-col h-full bg-background border-l">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <div>
          <h3 className="font-semibold">Participants</h3>
          <p className="text-sm text-muted-foreground">{totalCount} in meeting</p>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Participant list */}
      <ScrollArea className="flex-1 p-3">
        <div className="space-y-1">
          {/* Local participant first */}
          <ParticipantRow
            participant={localParticipant}
            isLocal={true}
            isHost={isHost}
          />

          {participants.length > 0 && (
            <>
              <Separator className="my-2" />
              <p className="text-xs text-muted-foreground px-2 py-1">
                Other Participants ({participants.length})
              </p>
            </>
          )}

          {/* Remote participants */}
          {participants.map((participant) => (
            <ParticipantRow
              key={participant.peerId}
              participant={participant}
              isHost={isHost}
            />
          ))}
        </div>
      </ScrollArea>
    </div>
  );
};

export default ParticipantListSidebar;
