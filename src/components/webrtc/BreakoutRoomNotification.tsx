import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, ArrowRight, Home, Megaphone } from "lucide-react";
import { cn } from "@/lib/utils";

interface BreakoutRoomNotificationProps {
  roomName: string | null;
  isInBreakoutRoom: boolean;
  onJoinBreakoutRoom?: () => void;
  onReturnToMain?: () => void;
  broadcastMessage?: string | null;
  onDismissBroadcast?: () => void;
}

const BreakoutRoomNotification = ({
  roomName,
  isInBreakoutRoom,
  onJoinBreakoutRoom,
  onReturnToMain,
  broadcastMessage,
  onDismissBroadcast,
}: BreakoutRoomNotificationProps) => {
  const [showJoinPrompt, setShowJoinPrompt] = useState(false);
  const [showBroadcast, setShowBroadcast] = useState(false);

  // Show join prompt when assigned to a room
  useEffect(() => {
    if (roomName && !isInBreakoutRoom) {
      setShowJoinPrompt(true);
    } else {
      setShowJoinPrompt(false);
    }
  }, [roomName, isInBreakoutRoom]);

  // Show broadcast message
  useEffect(() => {
    if (broadcastMessage) {
      setShowBroadcast(true);
      // Auto-dismiss after 10 seconds
      const timer = setTimeout(() => {
        setShowBroadcast(false);
        onDismissBroadcast?.();
      }, 10000);
      return () => clearTimeout(timer);
    }
  }, [broadcastMessage, onDismissBroadcast]);

  const handleJoin = () => {
    setShowJoinPrompt(false);
    onJoinBreakoutRoom?.();
  };

  return (
    <>
      {/* Join breakout room prompt */}
      {showJoinPrompt && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 animate-in slide-in-from-top-4 duration-300">
          <Card className="w-80 shadow-lg border-primary/20 bg-background/95 backdrop-blur">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                  <Users className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <CardTitle className="text-base">Breakout Room</CardTitle>
                  <CardDescription className="text-xs">
                    You've been assigned to a group
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between bg-muted/50 p-2 rounded-md">
                <span className="text-sm font-medium">{roomName}</span>
                <Badge variant="secondary" className="text-xs">
                  Ready
                </Badge>
              </div>
              <Button className="w-full" onClick={handleJoin}>
                Join Room
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Currently in breakout room indicator */}
      {isInBreakoutRoom && roomName && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-40">
          <div className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-full shadow-lg">
            <span className="w-2 h-2 rounded-full bg-primary-foreground animate-pulse" />
            <span className="text-sm font-medium">{roomName}</span>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-primary-foreground hover:bg-primary-foreground/20"
              onClick={onReturnToMain}
            >
              <Home className="w-3 h-3 mr-1" />
              Main
            </Button>
          </div>
        </div>
      )}

      {/* Broadcast message from host */}
      {showBroadcast && broadcastMessage && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 animate-in slide-in-from-bottom-4 duration-300">
          <Card className="w-96 shadow-lg border-accent/50 bg-accent/10 backdrop-blur">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-accent/20 flex items-center justify-center flex-shrink-0">
                  <Megaphone className="w-4 h-4 text-accent-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-accent-foreground mb-1">
                    Message from Host
                  </p>
                  <p className="text-sm">{broadcastMessage}</p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 flex-shrink-0"
                  onClick={() => {
                    setShowBroadcast(false);
                    onDismissBroadcast?.();
                  }}
                >
                  ×
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
};

export default BreakoutRoomNotification;
