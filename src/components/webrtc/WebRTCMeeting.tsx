import { useState, useEffect, useCallback, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Video, ArrowLeft, AlertCircle, RefreshCw, PenTool, Users, UserMinus, LayoutGrid, Crown, Shield } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useSyncedMeeting } from "@/hooks/useSyncedMeeting";
import { BreakoutRoom, WhiteboardAction, ParticipantRole } from "@/hooks/useWebRTC";
import { useRecording } from "@/hooks/useRecording";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import VideoGrid from "./VideoGrid";
import ChatPanel from "./ChatPanel";
import MeetingControls from "./MeetingControls";
import Whiteboard from "./Whiteboard";
import ParticipantListSidebar from "./ParticipantListSidebar";
import BreakoutRoomManager from "./BreakoutRoomManager";
import BreakoutRoomNotification from "./BreakoutRoomNotification";
import { cn } from "@/lib/utils";

interface ParticipantWithDbId {
  peerId: string;
  displayName: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  stream?: MediaStream | null;
  isHost?: boolean;
  role?: ParticipantRole;
  handRaised?: boolean;
  connectionQuality?: "good" | "medium" | "poor" | "disconnected";
  dbId?: string; // Database participant ID for role changes
}

interface WebRTCMeetingProps {
  roomId: string;
  displayName: string;
  email?: string;
  isHost?: boolean;
  classTitle?: string;
  onLeave?: () => void;
  onParticipantJoined?: (participant: any) => void;
  onParticipantLeft?: (peerId: string) => void;
}

const WebRTCMeeting = ({
  roomId,
  displayName,
  email,
  isHost = false,
  classTitle,
  onLeave,
  onParticipantJoined,
  onParticipantLeft,
}: WebRTCMeetingProps) => {
  const { toast } = useToast();
  const { user } = useAuth();
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isParticipantListOpen, setIsParticipantListOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hasInitialized, setHasInitialized] = useState(false);
  const [activeView, setActiveView] = useState<"video" | "whiteboard">("video");
  const [recordingBlob, setRecordingBlob] = useState<Blob | null>(null);
  const [isBreakoutManagerOpen, setIsBreakoutManagerOpen] = useState(false);
  const [breakoutRooms, setBreakoutRooms] = useState<BreakoutRoom[]>([]);
  const [previousRole, setPreviousRole] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const videoGridRef = useRef<HTMLDivElement>(null);

  const {
    // Initialization
    initialize,
    isInitialized,
    isRefreshing,
    refreshMeeting,
    isLoading,
    error,
    isConnected,
    isBanned,
    
    // Participants
    participants,
    participantCount,
    dbParticipants,
    
    // Local state
    localStream,
    screenStream,
    peerId,
    
    // Media
    audioEnabled,
    videoEnabled,
    isScreenSharing,
    handRaised,
    
    // Role (from database - source of truth)
    localRole,
    isHost: isEffectiveHost,
    isCohost: isEffectiveCohost,
    canManageParticipants,
    
    // Meeting state
    meetingRoom,
    localParticipant,
    
    // Chat & collaboration
    chatMessages,
    whiteboardActions,
    annotationActions,
    pinnedState,
    
    // Waiting room
    waitingParticipants,
    isInWaitingRoom,
    isAdmitted,
    waitingRoomDenied,
    
    // Breakout rooms
    breakoutConfig,
    assignedBreakoutRoom,
    isInBreakoutRoom,
    breakoutBroadcastMessage,
    
    // Media actions
    toggleAudio,
    toggleVideo,
    startScreenShare,
    stopScreenShare,
    toggleHandRaised,
    
    // Chat actions
    sendMessage,
    sendWhiteboardAction,
    sendAnnotationAction,
    broadcastPinState,
    
    // Host controls
    changeRole,
    banParticipant,
    muteAllParticipants,
    
    // Waiting room
    admitParticipant,
    denyParticipant,
    admitAllParticipants,
    
    // Breakout rooms
    startBreakoutRooms,
    endBreakoutRooms,
    broadcastToBreakoutRooms,
    joinBreakoutRoom,
    returnToMainRoom,
    clearBreakoutBroadcast,
    
    // Session
    endMeeting,
    leave,
  } = useSyncedMeeting({
    roomId,
    displayName,
    isHost,
    onLeave,
  });

  // Role change is now handled by useSyncedMeeting with toast notifications

  // Recording hook
  const {
    isRecording,
    isPaused: isRecordingPaused,
    formattedDuration: recordingDuration,
    startRecording,
    pauseRecording,
    resumeRecording,
    stopRecording,
    downloadRecording,
  } = useRecording({
    localStream,
    onRecordingComplete: (blob) => {
      setRecordingBlob(blob);
      toast({
        title: "Recording Complete",
        description: "Your recording is ready to download.",
      });
    },
  });

  // Initialize on mount
  useEffect(() => {
    if (!hasInitialized) {
      setHasInitialized(true);
      initialize().catch(console.error);
    }
  }, [hasInitialized, initialize]);

  // Handle fullscreen
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  // Handle leave
  const handleLeave = useCallback(() => {
    leave();
  }, [leave]);

  // Handle screen share toggle
  const handleToggleScreenShare = useCallback(async () => {
    if (isScreenSharing) {
      stopScreenShare();
    } else {
      try {
        await startScreenShare();
      } catch (err) {
        console.error("Failed to start screen share:", err);
      }
    }
  }, [isScreenSharing, startScreenShare, stopScreenShare]);

  // Handle recording start - collect all video elements
  const handleStartRecording = useCallback(() => {
    const videoElements = videoGridRef.current?.querySelectorAll("video");
    if (videoElements && videoElements.length > 0) {
      startRecording(Array.from(videoElements) as HTMLVideoElement[], localStream || undefined);
    } else if (localStream) {
      startRecording();
    }
  }, [startRecording, localStream]);

  // Handle stop recording and auto-download
  const handleStopRecording = useCallback(() => {
    stopRecording();
  }, [stopRecording]);

  // Download recording when blob is available
  useEffect(() => {
    if (recordingBlob) {
      downloadRecording(recordingBlob, `class-recording-${roomId}-${new Date().toISOString().slice(0, 10)}.webm`);
      setRecordingBlob(null);
    }
  }, [recordingBlob, downloadRecording, roomId]);

  // Handle whiteboard draw action - sync to other participants
  const handleWhiteboardDrawAction = useCallback((action: WhiteboardAction) => {
    sendWhiteboardAction(action);
  }, [sendWhiteboardAction]);

  // Retry connection
  const handleRetry = useCallback(() => {
    setHasInitialized(false);
  }, []);

  // Handle breakout room creation
  const handleCreateBreakoutRooms = useCallback((rooms: BreakoutRoom[]) => {
    setBreakoutRooms(rooms);
  }, []);

  // Handle starting breakout rooms
  const handleStartBreakout = useCallback(() => {
    startBreakoutRooms(breakoutRooms);
    setIsBreakoutManagerOpen(false);
    toast({
      title: "Breakout Rooms Started",
      description: `${breakoutRooms.length} rooms are now active.`,
    });
  }, [breakoutRooms, startBreakoutRooms, toast]);

  // Handle ending breakout rooms
  const handleEndBreakout = useCallback(() => {
    endBreakoutRooms();
    setBreakoutRooms([]);
    toast({
      title: "Breakout Rooms Closed",
      description: "All participants have returned to the main room.",
    });
  }, [endBreakoutRooms, toast]);

  // Handle moving participant between rooms (for live session)
  const handleMoveParticipant = useCallback((peerId: string, roomId: string) => {
    // This is handled internally by breakout config updates
    console.log("Move participant:", peerId, "to room:", roomId);
  }, []);

  // Get assigned breakout room name
  const getAssignedRoomName = useCallback(() => {
    if (!assignedBreakoutRoom || !breakoutConfig) return null;
    const room = breakoutConfig.rooms.find(r => r.id === assignedBreakoutRoom);
    return room?.name || null;
  }, [assignedBreakoutRoom, breakoutConfig]);

  // Map participants to include database IDs for role changes
  const participantsWithDbIds: ParticipantWithDbId[] = participants.map(p => {
    const dbParticipant = dbParticipants.find(dp => dp.peer_id === p.peerId);
    return {
      ...p,
      dbId: dbParticipant?.id,
    };
  });

  // State for tracking role change in progress
  const [changingRoleForPeerId, setChangingRoleForPeerId] = useState<string | null>(null);

  // Handle role change using database participant ID
  const handleRoleChange = useCallback(async (peerId: string, newRole: any) => {
    console.log("📊 [WebRTC] handleRoleChange called:", { peerId, newRole });
    console.log("📊 [WebRTC] Available dbParticipants:", dbParticipants.map(p => ({ id: p.id, peer_id: p.peer_id, display_name: p.display_name })));
    console.log("📊 [WebRTC] Available participants:", participants.map(p => ({ peerId: p.peerId, displayName: p.displayName })));
    
    // Find the database ID for this peer - try dbParticipants first
    let dbParticipant = dbParticipants.find(dp => dp.peer_id === peerId);
    
    // If not found in dbParticipants, we need to find the participant another way
    // The participant might be in the combined participants list with a dbId
    if (!dbParticipant) {
      const participantWithDbId = participantsWithDbIds.find(p => p.peerId === peerId);
      if (participantWithDbId?.dbId) {
        console.log("📊 [WebRTC] Found participant via participantsWithDbIds, dbId:", participantWithDbId.dbId);
        // Create a minimal object with the needed fields
        dbParticipant = { id: participantWithDbId.dbId, peer_id: peerId } as any;
      }
    }
    
    if (dbParticipant) {
      setChangingRoleForPeerId(peerId);
      console.log("📊 [WebRTC] Changing role for dbId:", dbParticipant.id, "peerId:", peerId, "to:", newRole);
      try {
        const success = await changeRole(dbParticipant.id, newRole);
        console.log("📊 [WebRTC] Role change result:", success);
        if (!success) {
          toast({
            title: "Role Change Failed",
            description: "Could not update the participant's role. Please try again.",
            variant: "destructive",
          });
        }
      } catch (err) {
        console.error("❌ [WebRTC] Role change exception:", err);
        toast({
          title: "Role Change Error",
          description: "An error occurred while changing the role.",
          variant: "destructive",
        });
      } finally {
        setChangingRoleForPeerId(null);
      }
    } else {
      console.error("❌ [WebRTC] Could not find DB participant for peerId:", peerId);
      toast({
        title: "Participant Not Found",
        description: "Could not find this participant. Try refreshing the meeting.",
        variant: "destructive",
      });
    }
  }, [dbParticipants, participants, participantsWithDbIds, changeRole, toast]);

  // Handle ban using peer ID (WebRTC handles it)
  const handleBan = useCallback((peerId: string) => {
    console.log("🚫 Banning participant with peerId:", peerId);
    banParticipant(peerId);
  }, [banParticipant]);

  // Banned state
  if (isBanned) {
    return (
      <Card className="w-full max-w-md mx-auto">
        <CardHeader className="text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-destructive/10 flex items-center justify-center">
            <UserMinus className="w-8 h-8 text-destructive" />
          </div>
          <CardTitle>Removed from Meeting</CardTitle>
          <CardDescription>You have been removed from this meeting by the host.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button className="w-full" onClick={handleLeave}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Leave
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Loading state
  if (isLoading && !isConnected) {
    return (
      <Card className="w-full max-w-md mx-auto">
        <CardHeader className="text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-primary/10 flex items-center justify-center">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          </div>
          <CardTitle>Connecting...</CardTitle>
          <CardDescription>
            Setting up your {isHost ? "class" : "connection"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              <span className="text-sm text-muted-foreground">
                Requesting camera and microphone access...
              </span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-accent animate-pulse" />
              <span className="text-sm text-muted-foreground">
                Establishing peer connection...
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Error state
  if (error && !isConnected) {
    return (
      <Card className="w-full max-w-md mx-auto">
        <CardHeader className="text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-destructive/10 flex items-center justify-center">
            <AlertCircle className="w-8 h-8 text-destructive" />
          </div>
          <CardTitle>Connection Failed</CardTitle>
          <CardDescription>{error}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Unable to connect</AlertTitle>
            <AlertDescription>
              {isHost
                ? "Could not start the class. Please check your camera/microphone permissions."
                : "Could not join the class. Make sure the host has started and the Room ID is correct."}
            </AlertDescription>
          </Alert>
          <div className="flex gap-3 justify-center">
            <Button variant="outline" onClick={handleLeave}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Go Back
            </Button>
            <Button onClick={handleRetry}>
              <RefreshCw className="w-4 h-4 mr-2" />
              Retry
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Meeting view
  return (
    <div
      ref={containerRef}
      className={cn(
        "flex flex-col h-full bg-background",
        isFullscreen && "fixed inset-0 z-50"
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b bg-background/95 backdrop-blur">
        <div className="flex items-center gap-3">
          <Video className="h-5 w-5 text-primary" />
          <div>
            <h2 className="font-semibold">
              {classTitle || (isHost ? "Live Class" : "Joined Class")}
            </h2>
            <div className="flex items-center gap-2">
              <Badge variant={isConnected ? "default" : "secondary"} className="text-xs">
                {isConnected ? "Connected" : "Connecting..."}
              </Badge>
              {localRole === "host" && (
                <Badge variant="outline" className="text-xs gap-1">
                  <Crown className="h-3 w-3" />
                  Host
                </Badge>
              )}
              {localRole === "cohost" && (
                <Badge variant="outline" className="text-xs gap-1">
                  <Shield className="h-3 w-3" />
                  Co-Host
                </Badge>
              )}
            </div>
          </div>
        </div>
        {/* View tabs, refresh button, and breakout button */}
        <div className="flex items-center gap-2">
          {/* Refresh Meeting Button */}
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1"
            onClick={refreshMeeting}
            disabled={isRefreshing}
          >
            <RefreshCw className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin")} />
            <span className="hidden sm:inline">
              {isRefreshing ? "Refreshing..." : "Refresh Meeting"}
            </span>
          </Button>
          
          <Tabs value={activeView} onValueChange={(v) => setActiveView(v as "video" | "whiteboard")}>
            <TabsList className="h-8">
              <TabsTrigger value="video" className="gap-1 text-xs">
                <Users className="h-3 w-3" />
                Video
              </TabsTrigger>
              <TabsTrigger value="whiteboard" className="gap-1 text-xs">
                <PenTool className="h-3 w-3" />
                Whiteboard
              </TabsTrigger>
            </TabsList>
          </Tabs>
          {/* Breakout rooms button - host/cohost only */}
          {(isHost || localRole === "host" || localRole === "cohost") && (
            <Button
              variant={breakoutConfig?.isActive ? "default" : "outline"}
              size="sm"
              className="h-8 gap-1"
              onClick={() => setIsBreakoutManagerOpen(true)}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {breakoutConfig?.isActive ? "Manage Rooms" : "Breakout"}
              </span>
              {breakoutConfig?.isActive && (
                <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-[10px]">
                  {breakoutConfig.rooms.length}
                </Badge>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* Main content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Main view area */}
        <div 
          ref={videoGridRef}
          className={cn("flex-1 overflow-hidden", (isChatOpen || isParticipantListOpen) && "lg:mr-80")}
        >
          {activeView === "video" ? (
            <VideoGrid
              localStream={localStream}
              participants={participants}
              localDisplayName={displayName}
              localPeerId={peerId}
              localAudioEnabled={audioEnabled}
              localVideoEnabled={videoEnabled}
              isLocalHost={isHost || localRole === "host"}
              localRole={localRole}
              localHandRaised={handRaised}
              screenShareStream={screenStream}
              isLocalScreenShare={isScreenSharing}
              onAnnotationAction={sendAnnotationAction}
              remoteAnnotations={annotationActions}
              syncedPinnedState={pinnedState}
              onBroadcastPin={(isHost || localRole === "host") ? broadcastPinState : undefined}
            />
          ) : (
            <Whiteboard 
              isReadOnly={false}
              onDrawAction={handleWhiteboardDrawAction}
              remoteActions={whiteboardActions}
            />
          )}
        </div>

        {/* Participant list sidebar */}
        {isParticipantListOpen && (
          <div className="w-80 h-full absolute right-0 top-0 bottom-0 lg:relative z-10">
            <ParticipantListSidebar
              participants={participantsWithDbIds.map(p => ({
                ...p,
                isHost: p.peerId.includes("-host"),
              }))}
              localParticipant={{
                peerId: peerId || "local",
                displayName: displayName,
                audioEnabled: audioEnabled,
                videoEnabled: videoEnabled,
                isHost: isHost,
                handRaised: handRaised,
                connectionQuality: "good",
              }}
              onClose={() => setIsParticipantListOpen(false)}
              isHost={isHost}
              localRole={localRole}
              onChangeRole={handleRoleChange}
              onBanParticipant={handleBan}
              changingRoleForPeerId={changingRoleForPeerId}
            />
          </div>
        )}

        {/* Chat panel */}
        {isChatOpen && !isParticipantListOpen && (
          <div className="w-80 h-full absolute right-0 top-0 bottom-0 lg:relative z-10">
            <ChatPanel
              messages={chatMessages}
              onSendMessage={sendMessage}
              onClose={() => setIsChatOpen(false)}
              currentPeerId={peerId}
            />
          </div>
        )}
      </div>

      {/* Controls */}
      <MeetingControls
        audioEnabled={audioEnabled}
        videoEnabled={videoEnabled}
        isScreenSharing={isScreenSharing}
        handRaised={handRaised}
        isHost={isHost}
        isFullscreen={isFullscreen}
        isChatOpen={isChatOpen}
        participantCount={participantCount}
        roomId={roomId}
        isRecording={isRecording}
        isRecordingPaused={isRecordingPaused}
        recordingDuration={recordingDuration}
        onStartRecording={handleStartRecording}
        onPauseRecording={pauseRecording}
        onResumeRecording={resumeRecording}
        onStopRecording={handleStopRecording}
        onToggleAudio={toggleAudio}
        onToggleVideo={toggleVideo}
        onToggleScreenShare={handleToggleScreenShare}
        onToggleHandRaised={toggleHandRaised}
        onToggleChat={() => {
          setIsChatOpen(!isChatOpen);
          if (!isChatOpen) setIsParticipantListOpen(false);
        }}
        onToggleParticipants={() => {
          setIsParticipantListOpen(!isParticipantListOpen);
          if (!isParticipantListOpen) setIsChatOpen(false);
        }}
        isParticipantListOpen={isParticipantListOpen}
        onToggleFullscreen={toggleFullscreen}
        onMuteAll={muteAllParticipants}
        onLeave={handleLeave}
      />

      {/* Breakout Room Manager Dialog */}
      <BreakoutRoomManager
        isOpen={isBreakoutManagerOpen}
        onClose={() => setIsBreakoutManagerOpen(false)}
        participants={participants}
        breakoutConfig={breakoutConfig}
        onCreateRooms={handleCreateBreakoutRooms}
        onStartBreakout={handleStartBreakout}
        onEndBreakout={handleEndBreakout}
        onMoveParticipant={handleMoveParticipant}
        onBroadcastMessage={broadcastToBreakoutRooms}
      />

      {/* Breakout Room Notification (for participants) */}
      <BreakoutRoomNotification
        roomName={getAssignedRoomName()}
        isInBreakoutRoom={isInBreakoutRoom}
        onJoinBreakoutRoom={joinBreakoutRoom}
        onReturnToMain={returnToMainRoom}
        broadcastMessage={breakoutBroadcastMessage}
        onDismissBroadcast={clearBreakoutBroadcast}
      />
    </div>
  );
};

export default WebRTCMeeting;

// Export helper for generating room IDs
export const generateRoomId = (): string => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let result = "";
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};
