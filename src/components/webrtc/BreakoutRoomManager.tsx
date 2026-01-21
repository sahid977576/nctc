import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { 
  Users, 
  Plus, 
  Shuffle, 
  Play, 
  Square, 
  MessageSquare, 
  User, 
  ArrowRight,
  X,
  Megaphone
} from "lucide-react";
import { Participant } from "@/hooks/useWebRTC";
import { cn } from "@/lib/utils";

export interface BreakoutRoom {
  id: string;
  name: string;
  participants: string[]; // peerId list
}

export interface BreakoutRoomConfig {
  rooms: BreakoutRoom[];
  isActive: boolean;
  durationMinutes?: number;
}

interface BreakoutRoomManagerProps {
  isOpen: boolean;
  onClose: () => void;
  participants: Participant[];
  breakoutConfig: BreakoutRoomConfig | null;
  onCreateRooms: (rooms: BreakoutRoom[]) => void;
  onStartBreakout: () => void;
  onEndBreakout: () => void;
  onMoveParticipant: (peerId: string, roomId: string) => void;
  onBroadcastMessage: (message: string) => void;
}

const BreakoutRoomManager = ({
  isOpen,
  onClose,
  participants,
  breakoutConfig,
  onCreateRooms,
  onStartBreakout,
  onEndBreakout,
  onMoveParticipant,
  onBroadcastMessage,
}: BreakoutRoomManagerProps) => {
  const [numRooms, setNumRooms] = useState(2);
  const [rooms, setRooms] = useState<BreakoutRoom[]>([]);
  const [showBroadcastDialog, setShowBroadcastDialog] = useState(false);
  const [broadcastText, setBroadcastText] = useState("");
  const [showEndConfirm, setShowEndConfirm] = useState(false);

  const isActive = breakoutConfig?.isActive || false;

  // Generate room names
  const generateRoomName = (index: number) => `Room ${index + 1}`;

  // Create rooms with no assignments
  const handleCreateRooms = useCallback(() => {
    const newRooms: BreakoutRoom[] = [];
    for (let i = 0; i < numRooms; i++) {
      newRooms.push({
        id: `breakout-${Date.now()}-${i}`,
        name: generateRoomName(i),
        participants: [],
      });
    }
    setRooms(newRooms);
  }, [numRooms]);

  // Auto-assign participants randomly
  const handleAutoAssign = useCallback(() => {
    if (rooms.length === 0) return;

    const shuffled = [...participants]
      .filter(p => p.role !== "host" && p.role !== "cohost")
      .sort(() => Math.random() - 0.5);

    const newRooms = rooms.map((room, index) => ({
      ...room,
      participants: [] as string[],
    }));

    shuffled.forEach((participant, index) => {
      const roomIndex = index % newRooms.length;
      newRooms[roomIndex].participants.push(participant.peerId);
    });

    setRooms(newRooms);
  }, [rooms, participants]);

  // Move a participant to a room
  const handleMoveToRoom = useCallback((peerId: string, roomId: string) => {
    setRooms((prev) =>
      prev.map((room) => ({
        ...room,
        participants:
          room.id === roomId
            ? [...room.participants.filter((p) => p !== peerId), peerId]
            : room.participants.filter((p) => p !== peerId),
      }))
    );
  }, []);

  // Remove participant from all rooms (back to main)
  const handleRemoveFromRooms = useCallback((peerId: string) => {
    setRooms((prev) =>
      prev.map((room) => ({
        ...room,
        participants: room.participants.filter((p) => p !== peerId),
      }))
    );
  }, []);

  // Start breakout rooms
  const handleStart = useCallback(() => {
    onCreateRooms(rooms);
    onStartBreakout();
  }, [rooms, onCreateRooms, onStartBreakout]);

  // End breakout and bring everyone back
  const handleEndBreakout = useCallback(() => {
    onEndBreakout();
    setShowEndConfirm(false);
    setRooms([]);
  }, [onEndBreakout]);

  // Broadcast message
  const handleBroadcast = useCallback(() => {
    if (broadcastText.trim()) {
      onBroadcastMessage(broadcastText.trim());
      setBroadcastText("");
      setShowBroadcastDialog(false);
    }
  }, [broadcastText, onBroadcastMessage]);

  // Get participant display name
  const getParticipantName = (peerId: string) => {
    const p = participants.find((p) => p.peerId === peerId);
    return p?.displayName || "Unknown";
  };

  // Get unassigned participants
  const assignedPeerIds = new Set(rooms.flatMap((r) => r.participants));
  const unassignedParticipants = participants.filter(
    (p) => !assignedPeerIds.has(p.peerId) && p.role !== "host" && p.role !== "cohost"
  );

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="w-5 h-5" />
              Breakout Rooms
              {isActive && (
                <Badge variant="default" className="ml-2 bg-emerald-500">
                  Active
                </Badge>
              )}
            </DialogTitle>
            <DialogDescription>
              {isActive
                ? "Manage active breakout rooms or end the session to bring everyone back."
                : "Create breakout rooms and assign participants for small group discussions."}
            </DialogDescription>
          </DialogHeader>

          <ScrollArea className="flex-1 -mx-6 px-6">
            {!isActive ? (
              <div className="space-y-4">
                {/* Room creation */}
                {rooms.length === 0 ? (
                  <div className="space-y-4">
                    <div className="flex items-end gap-3">
                      <div className="flex-1">
                        <Label htmlFor="numRooms">Number of Rooms</Label>
                        <Input
                          id="numRooms"
                          type="number"
                          min={2}
                          max={10}
                          value={numRooms}
                          onChange={(e) => setNumRooms(parseInt(e.target.value) || 2)}
                          className="mt-1"
                        />
                      </div>
                      <Button onClick={handleCreateRooms}>
                        <Plus className="w-4 h-4 mr-2" />
                        Create Rooms
                      </Button>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {participants.length} participants available ({participants.filter(p => p.role !== "host" && p.role !== "cohost").length} can be assigned)
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Auto-assign button */}
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">
                        {rooms.length} rooms created
                      </span>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={handleAutoAssign}>
                          <Shuffle className="w-4 h-4 mr-2" />
                          Auto-assign
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setRooms([])}
                        >
                          <X className="w-4 h-4 mr-2" />
                          Clear
                        </Button>
                      </div>
                    </div>

                    <Separator />

                    {/* Unassigned participants */}
                    {unassignedParticipants.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-sm font-medium text-muted-foreground">
                          Unassigned ({unassignedParticipants.length})
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          {unassignedParticipants.map((p) => (
                            <div
                              key={p.peerId}
                              className="flex items-center gap-2 bg-muted px-2 py-1 rounded-md text-sm"
                            >
                              <User className="w-3 h-3" />
                              <span className="truncate max-w-[100px]">
                                {p.displayName}
                              </span>
                              <Select
                                onValueChange={(roomId) =>
                                  handleMoveToRoom(p.peerId, roomId)
                                }
                              >
                                <SelectTrigger className="h-6 w-6 p-0 border-0">
                                  <ArrowRight className="w-3 h-3" />
                                </SelectTrigger>
                                <SelectContent>
                                  {rooms.map((room) => (
                                    <SelectItem key={room.id} value={room.id}>
                                      {room.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Room list */}
                    <div className="grid grid-cols-2 gap-3">
                      {rooms.map((room) => (
                        <div
                          key={room.id}
                          className="border rounded-lg p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <h4 className="font-medium text-sm">{room.name}</h4>
                            <Badge variant="secondary" className="text-xs">
                              {room.participants.length}
                            </Badge>
                          </div>
                          <div className="space-y-1 min-h-[60px]">
                            {room.participants.length === 0 ? (
                              <p className="text-xs text-muted-foreground italic">
                                No participants
                              </p>
                            ) : (
                              room.participants.map((peerId) => (
                                <div
                                  key={peerId}
                                  className="flex items-center justify-between text-sm bg-muted/50 px-2 py-1 rounded"
                                >
                                  <span className="truncate max-w-[120px]">
                                    {getParticipantName(peerId)}
                                  </span>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-5 w-5"
                                    onClick={() => handleRemoveFromRooms(peerId)}
                                  >
                                    <X className="w-3 h-3" />
                                  </Button>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            ) : (
              /* Active breakout session */
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  {breakoutConfig?.rooms.map((room) => (
                    <div
                      key={room.id}
                      className="border rounded-lg p-3 space-y-2 border-emerald-500/50 bg-emerald-500/5"
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="font-medium text-sm flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                          {room.name}
                        </h4>
                        <Badge variant="secondary" className="text-xs">
                          {room.participants.length} active
                        </Badge>
                      </div>
                      <div className="space-y-1">
                        {room.participants.map((peerId) => (
                          <div
                            key={peerId}
                            className="text-sm text-muted-foreground truncate"
                          >
                            {getParticipantName(peerId)}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <Separator />

                {/* Host actions during active session */}
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => setShowBroadcastDialog(true)}
                  >
                    <Megaphone className="w-4 h-4 mr-2" />
                    Broadcast Message
                  </Button>
                </div>
              </div>
            )}
          </ScrollArea>

          <DialogFooter className="mt-4">
            {!isActive ? (
              <>
                <Button variant="outline" onClick={onClose}>
                  Cancel
                </Button>
                <Button
                  onClick={handleStart}
                  disabled={rooms.length === 0 || rooms.every((r) => r.participants.length === 0)}
                >
                  <Play className="w-4 h-4 mr-2" />
                  Open Rooms
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" onClick={onClose}>
                  Close
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => setShowEndConfirm(true)}
                >
                  <Square className="w-4 h-4 mr-2" />
                  Close All Rooms
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Broadcast message dialog */}
      <Dialog open={showBroadcastDialog} onOpenChange={setShowBroadcastDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Megaphone className="w-5 h-5" />
              Broadcast to All Rooms
            </DialogTitle>
            <DialogDescription>
              Send a message to all breakout rooms simultaneously.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              placeholder="Type your message..."
              value={broadcastText}
              onChange={(e) => setBroadcastText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleBroadcast()}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowBroadcastDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleBroadcast} disabled={!broadcastText.trim()}>
              <MessageSquare className="w-4 h-4 mr-2" />
              Send
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* End confirmation */}
      <AlertDialog open={showEndConfirm} onOpenChange={setShowEndConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Close All Breakout Rooms?</AlertDialogTitle>
            <AlertDialogDescription>
              This will end all breakout sessions and bring all participants back to
              the main room.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleEndBreakout}>
              Close Rooms
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default BreakoutRoomManager;
