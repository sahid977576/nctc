import { X, Check, XIcon, Users, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { WaitingParticipant } from "@/hooks/useWebRTC";
import { formatDistanceToNow } from "date-fns";

interface WaitingRoomPanelProps {
  waitingParticipants: WaitingParticipant[];
  onAdmit: (peerId: string) => void;
  onDeny: (peerId: string) => void;
  onAdmitAll: () => void;
  onClose: () => void;
}

const WaitingRoomPanel = ({
  waitingParticipants,
  onAdmit,
  onDeny,
  onAdmitAll,
  onClose,
}: WaitingRoomPanelProps) => {
  return (
    <div className="flex flex-col h-full bg-background border-l">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-primary" />
          <div>
            <h3 className="font-semibold">Waiting Room</h3>
            <p className="text-sm text-muted-foreground">
              {waitingParticipants.length} waiting
            </p>
          </div>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Admit all button */}
      {waitingParticipants.length > 1 && (
        <div className="p-3 border-b">
          <Button 
            className="w-full gap-2" 
            size="sm"
            onClick={onAdmitAll}
          >
            <UserPlus className="h-4 w-4" />
            Admit All ({waitingParticipants.length})
          </Button>
        </div>
      )}

      {/* Waiting list */}
      <ScrollArea className="flex-1 p-3">
        {waitingParticipants.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Users className="h-12 w-12 text-muted-foreground/30 mb-3" />
            <p className="text-sm text-muted-foreground">
              No one is waiting to join
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {waitingParticipants.map((participant) => (
              <div
                key={participant.peerId}
                className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
              >
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <span className="text-sm font-medium text-primary">
                    {participant.displayName.charAt(0).toUpperCase()}
                  </span>
                </div>
                
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">
                    {participant.displayName}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Waiting {formatDistanceToNow(participant.requestedAt, { addSuffix: false })}
                  </p>
                </div>
                
                <div className="flex items-center gap-1 flex-shrink-0">
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                    onClick={() => onDeny(participant.peerId)}
                  >
                    <XIcon className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => onAdmit(participant.peerId)}
                  >
                    <Check className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
};

export default WaitingRoomPanel;