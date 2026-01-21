import { Loader2, Clock, UserX } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface WaitingRoomProps {
  displayName: string;
  onLeave: () => void;
  isDenied?: boolean;
}

const WaitingRoom = ({ displayName, onLeave, isDenied = false }: WaitingRoomProps) => {
  if (isDenied) {
    return (
      <Card className="w-full max-w-md mx-auto">
        <CardHeader className="text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-destructive/10 flex items-center justify-center">
            <UserX className="w-8 h-8 text-destructive" />
          </div>
          <CardTitle>Entry Denied</CardTitle>
          <CardDescription>
            The host has denied your request to join this meeting.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button className="w-full" onClick={onLeave}>
            Leave
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md mx-auto">
      <CardHeader className="text-center">
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-primary/10 flex items-center justify-center">
          <Clock className="w-8 h-8 text-primary" />
        </div>
        <CardTitle>Waiting Room</CardTitle>
        <CardDescription>
          Please wait while the host admits you to the meeting
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-center gap-3 p-4 bg-muted rounded-lg">
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
          <span className="text-sm text-muted-foreground">
            Waiting for host approval...
          </span>
        </div>
        <p className="text-center text-sm text-muted-foreground">
          You're joining as <span className="font-medium text-foreground">{displayName}</span>
        </p>
        <Button variant="outline" className="w-full" onClick={onLeave}>
          Leave Waiting Room
        </Button>
      </CardContent>
    </Card>
  );
};

export default WaitingRoom;