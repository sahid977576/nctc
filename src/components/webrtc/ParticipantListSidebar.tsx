import { useState } from "react";
import { X, Mic, MicOff, Video, VideoOff, Hand, Wifi, WifiOff, WifiLow, Crown, User, Shield, UserMinus, MoreVertical, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { ParticipantRole } from "@/hooks/useWebRTC";

export interface ParticipantInfo {
  peerId: string;
  displayName: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  isHost?: boolean;
  role?: ParticipantRole;
  handRaised?: boolean;
  connectionQuality?: "good" | "medium" | "poor" | "disconnected";
}

interface ParticipantListSidebarProps {
  participants: ParticipantInfo[];
  localParticipant: ParticipantInfo;
  onClose: () => void;
  onMuteParticipant?: (peerId: string) => void;
  onChangeRole?: (peerId: string, role: ParticipantRole) => void;
  onBanParticipant?: (peerId: string) => void;
  isHost?: boolean;
  localRole?: ParticipantRole;
  changingRoleForPeerId?: string | null;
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

const RoleBadge = ({ role }: { role?: ParticipantRole }) => {
  if (!role || role === "participant") return null;
  
  return (
    <Badge 
      variant="secondary" 
      className={cn(
        "text-[10px] px-1.5 py-0 h-4",
        role === "host" && "bg-primary text-primary-foreground",
        role === "cohost" && "bg-accent text-accent-foreground"
      )}
    >
      {role === "host" ? "Host" : "Co-Host"}
    </Badge>
  );
};

const ParticipantRow = ({
  participant,
  isLocal = false,
  canManage = false,
  onMakeHost,
  onMakeCoHost,
  onMakeParticipant,
  onBan,
  isChangingRole = false,
}: {
  participant: ParticipantInfo;
  isLocal?: boolean;
  canManage?: boolean;
  onMakeHost?: () => void;
  onMakeCoHost?: () => void;
  onMakeParticipant?: () => void;
  onBan?: () => void;
  isChangingRole?: boolean;
}) => {
  const [showBanDialog, setShowBanDialog] = useState(false);
  const effectiveRole = participant.role || (participant.isHost ? "host" : "participant");

  return (
    <>
      <div
        className={cn(
          "flex items-center gap-3 p-2.5 rounded-lg transition-colors group",
          isLocal ? "bg-primary/5 border border-primary/10" : "hover:bg-muted/50"
        )}
      >
        {/* Avatar */}
        <div className="relative flex-shrink-0">
          <div className="w-9 h-9 rounded-full bg-muted flex items-center justify-center">
            <User className="w-4 h-4 text-muted-foreground" />
          </div>
          {(effectiveRole === "host" || effectiveRole === "cohost") && (
            <div className={cn(
              "absolute -top-1 -right-1 rounded-full p-0.5",
              effectiveRole === "host" ? "bg-primary" : "bg-accent"
            )}>
              {effectiveRole === "host" ? (
                <Crown className="w-2.5 h-2.5 text-primary-foreground" />
              ) : (
                <Shield className="w-2.5 h-2.5 text-accent-foreground" />
              )}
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
            <RoleBadge role={effectiveRole} />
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
          
          {/* Host controls dropdown */}
          {canManage && !isLocal && (
            isChangingRole ? (
              <div className="h-7 w-7 flex items-center justify-center">
                <Loader2 className="w-4 h-4 animate-spin text-primary" />
              </div>
            ) : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <MoreVertical className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                {effectiveRole !== "host" && onMakeHost && (
                  <DropdownMenuItem onClick={onMakeHost}>
                    <Crown className="w-4 h-4 mr-2" />
                    Make Host
                  </DropdownMenuItem>
                )}
                {effectiveRole !== "cohost" && onMakeCoHost && (
                  <DropdownMenuItem onClick={onMakeCoHost}>
                    <Shield className="w-4 h-4 mr-2" />
                    Make Co-Host
                  </DropdownMenuItem>
                )}
                {effectiveRole !== "participant" && onMakeParticipant && (
                  <DropdownMenuItem onClick={onMakeParticipant}>
                    <User className="w-4 h-4 mr-2" />
                    Remove Host Privileges
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem 
                  onClick={() => setShowBanDialog(true)}
                  className="text-destructive focus:text-destructive"
                >
                  <UserMinus className="w-4 h-4 mr-2" />
                  Remove from Meeting
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            )
          )}
        </div>
      </div>

      {/* Ban confirmation dialog */}
      <AlertDialog open={showBanDialog} onOpenChange={setShowBanDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Participant</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove {participant.displayName} from this meeting? 
              They will not be able to rejoin.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={() => {
                onBan?.();
                setShowBanDialog(false);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

const ParticipantListSidebar = ({
  participants,
  localParticipant,
  onClose,
  onChangeRole,
  onBanParticipant,
  isHost = false,
  localRole = "participant",
  changingRoleForPeerId = null,
}: ParticipantListSidebarProps) => {
  const totalCount = participants.length + 1; // +1 for local participant
  // CRITICAL FIX: Use isHost prop as fallback for canManage
  // This handles the race condition where localRole may not be set yet from DB
  const canManage = localRole === "host" || localRole === "cohost" || isHost;

  // Separate hosts/cohosts from regular participants
  const hostsAndCohosts = participants.filter(
    p => p.role === "host" || p.role === "cohost" || p.isHost
  );
  const regularParticipants = participants.filter(
    p => p.role !== "host" && p.role !== "cohost" && !p.isHost
  );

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
            participant={{
              ...localParticipant,
              role: localRole,
            }}
            isLocal={true}
          />

          {/* Hosts and Co-hosts */}
          {hostsAndCohosts.length > 0 && (
            <>
              <Separator className="my-2" />
              <p className="text-xs text-muted-foreground px-2 py-1 flex items-center gap-1">
                <Crown className="w-3 h-3" />
                Hosts & Co-Hosts ({hostsAndCohosts.length})
              </p>
              {hostsAndCohosts.map((participant) => (
                <ParticipantRow
                  key={participant.peerId}
                  participant={participant}
                  canManage={canManage}
                  onMakeHost={() => onChangeRole?.(participant.peerId, "host")}
                  onMakeCoHost={() => onChangeRole?.(participant.peerId, "cohost")}
                  onMakeParticipant={() => onChangeRole?.(participant.peerId, "participant")}
                  onBan={() => onBanParticipant?.(participant.peerId)}
                  isChangingRole={changingRoleForPeerId === participant.peerId}
                />
              ))}
            </>
          )}

          {/* Regular participants */}
          {regularParticipants.length > 0 && (
            <>
              <Separator className="my-2" />
              <p className="text-xs text-muted-foreground px-2 py-1">
                Participants ({regularParticipants.length})
              </p>
              {regularParticipants.map((participant) => (
                <ParticipantRow
                  key={participant.peerId}
                  participant={participant}
                  canManage={canManage}
                  onMakeHost={() => onChangeRole?.(participant.peerId, "host")}
                  onMakeCoHost={() => onChangeRole?.(participant.peerId, "cohost")}
                  onMakeParticipant={() => onChangeRole?.(participant.peerId, "participant")}
                  onBan={() => onBanParticipant?.(participant.peerId)}
                  isChangingRole={changingRoleForPeerId === participant.peerId}
                />
              ))}
            </>
          )}
        </div>
      </ScrollArea>
    </div>
  );
};

export default ParticipantListSidebar;