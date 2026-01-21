import { useState, useEffect, useCallback, useRef } from "react";
import { useWebRTC, Participant, ParticipantRole } from "./useWebRTC";
import { useMeetingState, MeetingParticipant, MeetingRole } from "./useMeetingState";
import { useAuth } from "./useAuth";
import { useToast } from "./use-toast";

interface UseSyncedMeetingProps {
  roomId: string;
  displayName: string;
  isHost: boolean;
  liveClassId?: string;
  enableWaitingRoom?: boolean;
  onLeave?: () => void;
}

/**
 * Unified hook that combines WebRTC for media and Supabase for real-time state sync
 * - WebRTC handles: audio/video/screen share streams
 * - Supabase handles: roles, permissions, participant list, persist across refresh
 */
export const useSyncedMeeting = ({
  roomId,
  displayName,
  isHost: initialIsHost,
  liveClassId,
  enableWaitingRoom = false,
  onLeave,
}: UseSyncedMeetingProps) => {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const userId = user?.id || "";
  const profileId = profile?.id || "";

  // Track if WebRTC has initialized and provided a peer ID
  const [webrtcPeerId, setWebrtcPeerId] = useState<string>("");
  const [isInitialized, setIsInitialized] = useState(false);
  const [localRoleOverride, setLocalRoleOverride] = useState<MeetingRole | null>(null);
  const [wasBannedFromDb, setWasBannedFromDb] = useState(false);
  const initializingRef = useRef(false);

  // Callbacks for meeting state
  const handleParticipantJoinedState = useCallback((participant: MeetingParticipant) => {
    console.log("📊 [State] Participant joined:", participant.display_name);
  }, []);

  const handleParticipantLeftState = useCallback((participantId: string) => {
    console.log("📊 [State] Participant left:", participantId);
  }, []);

  const handleRoleChanged = useCallback((participantId: string, newRole: MeetingRole, isLocalUser: boolean) => {
    console.log("📊 [State] Role changed:", participantId, "->", newRole, "isLocal:", isLocalUser);
    
    if (isLocalUser) {
      // Immediately update local role override so UI reflects instantly
      setLocalRoleOverride(newRole);
      
      const roleLabels: Record<string, string> = {
        host: "Host",
        cohost: "Co-Host", 
        participant: "Participant"
      };
      
      toast({
        title: "Role Updated",
        description: `You are now a ${roleLabels[newRole] || newRole}`,
      });
    }
  }, [toast]);

  const handleMeetingEnded = useCallback(() => {
    console.log("📊 [State] Meeting ended");
    onLeave?.();
  }, [onLeave]);

  const handleBanned = useCallback(() => {
    console.log("🚫 [State] User was banned from DB");
    setWasBannedFromDb(true);
  }, []);

  // WebRTC hook for media
  const webrtc = useWebRTC({
    roomId,
    displayName,
    isHost: initialIsHost,
    enableWaitingRoom,
    onParticipantJoined: (p) => console.log("🎥 [WebRTC] Participant joined:", p.displayName),
    onParticipantLeft: (peerId) => console.log("🎥 [WebRTC] Participant left:", peerId),
  });

  // Meeting state hook - initialized after we have a peer ID
  const meetingState = useMeetingState({
    roomId,
    userId,
    displayName,
    isHost: initialIsHost,
    peerId: webrtcPeerId,
    onParticipantJoined: handleParticipantJoinedState,
    onParticipantLeft: handleParticipantLeftState,
    onRoleChanged: handleRoleChanged,
    onMeetingEnded: handleMeetingEnded,
    onBanned: handleBanned,
  });

  // Initialize WebRTC first, then meeting state uses the peer ID
  const initialize = useCallback(async () => {
    if (initializingRef.current || isInitialized) return;
    initializingRef.current = true;

    try {
      await webrtc.initialize();
    } finally {
      initializingRef.current = false;
    }
  }, [webrtc.initialize, isInitialized]);

  // Track peer ID from WebRTC
  useEffect(() => {
    if (webrtc.peerId && webrtc.peerId !== webrtcPeerId) {
      setWebrtcPeerId(webrtc.peerId);
      setIsInitialized(true);
    }
  }, [webrtc.peerId, webrtcPeerId]);

  // Sync local state changes to database
  const syncLocalState = useCallback(async () => {
    if (!meetingState.localParticipant) return;

    await meetingState.updateLocalState({
      audio_enabled: webrtc.audioEnabled,
      video_enabled: webrtc.videoEnabled,
      hand_raised: webrtc.handRaised,
      is_screen_sharing: webrtc.isScreenSharing,
    });
  }, [
    meetingState.localParticipant,
    meetingState.updateLocalState,
    webrtc.audioEnabled,
    webrtc.videoEnabled,
    webrtc.handRaised,
    webrtc.isScreenSharing,
  ]);

  // Sync on state changes
  useEffect(() => {
    if (isInitialized) {
      syncLocalState();
    }
  }, [
    isInitialized,
    webrtc.audioEnabled,
    webrtc.videoEnabled,
    webrtc.handRaised,
    webrtc.isScreenSharing,
  ]);

  // Handle role changes from database to WebRTC
  useEffect(() => {
    if (meetingState.localParticipant) {
      const dbRole = meetingState.localParticipant.role as ParticipantRole;
      if (dbRole !== webrtc.localRole) {
        // Database has different role - this is the source of truth
        console.log("🔄 Syncing role from DB:", dbRole, "current:", webrtc.localRole);
      }
    }
  }, [meetingState.localParticipant?.role, webrtc.localRole]);

  // Combined change role function - uses database as source of truth
  const changeRole = useCallback(async (participantId: string, newRole: MeetingRole) => {
    if (!meetingState.canManageParticipants) {
      console.warn("Not authorized to change roles");
      return false;
    }

    console.log("🔄 [Sync] Changing role for:", participantId, "to:", newRole);

    // Update in database first (source of truth) - realtime subscription will propagate
    const success = await meetingState.changeParticipantRole(participantId, newRole);
    
    if (success) {
      // Also broadcast via WebRTC for immediate mesh notification
      const participant = meetingState.participants.find(p => p.id === participantId);
      if (participant) {
        webrtc.changeParticipantRole(participant.peer_id, newRole);
      }
    }
    
    return success;
  }, [meetingState.canManageParticipants, meetingState.changeParticipantRole, meetingState.participants, webrtc.changeParticipantRole]);

  // Combined ban function - uses both DB and WebRTC
  const banParticipant = useCallback(async (peerId: string, reason?: string) => {
    if (!meetingState.canManageParticipants) {
      console.warn("Not authorized to ban participants");
      return;
    }

    console.log("🚫 [Sync] Banning participant with peerId:", peerId);

    // Find the participant in DB by peer_id
    const participant = meetingState.participants.find(p => p.peer_id === peerId);
    
    // Ban via WebRTC (immediate disconnect via P2P)
    webrtc.banParticipant(peerId, reason);
    
    // Also ban via database (triggers realtime subscription on banned user)
    if (participant) {
      await meetingState.banParticipantInDb(participant.id);
    }
  }, [meetingState.canManageParticipants, meetingState.participants, meetingState.banParticipantInDb, webrtc.banParticipant]);

  // Combined end meeting function
  const endMeeting = useCallback(async () => {
    await meetingState.endMeeting();
    webrtc.endSession();
    onLeave?.();
  }, [meetingState.endMeeting, webrtc.endSession, onLeave]);

  // Combined leave function
  const leave = useCallback(async () => {
    await meetingState.leaveMeeting();
    webrtc.endSession();
    onLeave?.();
  }, [meetingState.leaveMeeting, webrtc.endSession, onLeave]);

  // Get combined participants list - prefer database state for roles
  const getCombinedParticipants = useCallback((): Participant[] => {
    return webrtc.participants.map(p => {
      // Find matching database participant
      const dbParticipant = meetingState.participants.find(
        mp => mp.peer_id === p.peerId
      );

      if (dbParticipant) {
        return {
          ...p,
          role: dbParticipant.role as ParticipantRole,
          audioEnabled: dbParticipant.audio_enabled,
          videoEnabled: dbParticipant.video_enabled,
        };
      }
      return p;
    });
  }, [webrtc.participants, meetingState.participants]);

  // Determine effective role - prefer override (from realtime), then DB, then WebRTC
  const effectiveRole = localRoleOverride || (meetingState.localParticipant?.role as ParticipantRole) || webrtc.localRole;
  const isEffectiveHost = effectiveRole === "host";
  const isEffectiveCohost = effectiveRole === "cohost";
  const canManage = isEffectiveHost || isEffectiveCohost;

  // Combined banned state from both sources
  const isBannedCombined = webrtc.isBanned || wasBannedFromDb || meetingState.isBanned;

  return {
    // Initialization
    initialize,
    isInitialized,
    
    // Loading/Error states
    isLoading: meetingState.isLoading || webrtc.isConnecting,
    error: meetingState.error || webrtc.error,
    
    // Connection state
    isConnected: webrtc.isConnected && !!meetingState.meetingRoom,
    isBanned: isBannedCombined,
    
    // Participants (combined view)
    participants: getCombinedParticipants(),
    participantCount: webrtc.participantCount,
    dbParticipants: meetingState.participants,
    
    // Local state
    localStream: webrtc.localStream,
    screenStream: webrtc.screenStream,
    peerId: webrtc.peerId,
    
    // Media state
    audioEnabled: webrtc.audioEnabled,
    videoEnabled: webrtc.videoEnabled,
    isScreenSharing: webrtc.isScreenSharing,
    handRaised: webrtc.handRaised,
    
    // Role & permissions (from database - source of truth)
    localRole: effectiveRole,
    isHost: isEffectiveHost,
    isCohost: isEffectiveCohost,
    canManageParticipants: canManage,
    
    // Meeting state
    meetingRoom: meetingState.meetingRoom,
    localParticipant: meetingState.localParticipant,
    
    // Chat & collaboration
    chatMessages: webrtc.chatMessages,
    whiteboardActions: webrtc.whiteboardActions,
    annotationActions: webrtc.annotationActions,
    pinnedState: webrtc.pinnedState,
    
    // Waiting room
    waitingParticipants: webrtc.waitingParticipants,
    isInWaitingRoom: webrtc.isInWaitingRoom,
    isAdmitted: webrtc.isAdmitted,
    waitingRoomDenied: webrtc.waitingRoomDenied,
    
    // Breakout rooms
    breakoutConfig: webrtc.breakoutConfig,
    assignedBreakoutRoom: webrtc.assignedBreakoutRoom,
    isInBreakoutRoom: webrtc.isInBreakoutRoom,
    breakoutBroadcastMessage: webrtc.breakoutBroadcastMessage,
    
    // Actions - Media
    toggleAudio: webrtc.toggleAudio,
    toggleVideo: webrtc.toggleVideo,
    startScreenShare: webrtc.startScreenShare,
    stopScreenShare: webrtc.stopScreenShare,
    toggleHandRaised: webrtc.toggleHandRaised,
    
    // Actions - Chat & Collaboration
    sendMessage: webrtc.sendMessage,
    sendWhiteboardAction: webrtc.sendWhiteboardAction,
    sendAnnotationAction: webrtc.sendAnnotationAction,
    broadcastPinState: webrtc.broadcastPinState,
    
    // Actions - Host controls
    changeRole,
    banParticipant,
    muteAllParticipants: webrtc.muteAllParticipants,
    
    // Actions - Waiting room
    admitParticipant: webrtc.admitParticipant,
    denyParticipant: webrtc.denyParticipant,
    admitAllParticipants: webrtc.admitAllParticipants,
    
    // Actions - Breakout rooms
    startBreakoutRooms: webrtc.startBreakoutRooms,
    endBreakoutRooms: webrtc.endBreakoutRooms,
    broadcastToBreakoutRooms: webrtc.broadcastToBreakoutRooms,
    joinBreakoutRoom: webrtc.joinBreakoutRoom,
    returnToMainRoom: webrtc.returnToMainRoom,
    clearBreakoutBroadcast: webrtc.clearBreakoutBroadcast,
    
    // Actions - Session
    endMeeting,
    leave,
  };
};

export default useSyncedMeeting;
