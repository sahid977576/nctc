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
 * ARCHITECTURE OVERVIEW - SINGLE SOURCE OF TRUTH
 * 
 * Supabase Database = SINGLE SOURCE OF TRUTH for:
 * - Participant list (who is in the meeting)
 * - Roles (host/cohost/participant)
 * - Connection status (is_connected)
 * - Mute/video states
 * - Screen sharing status
 * 
 * WebRTC (PeerJS) = MEDIA ONLY:
 * - Audio/video/screen share streams
 * - Data channels for chat, whiteboard, etc.
 * 
 * ALL UI state updates come from Supabase Realtime events.
 * Local changes go to DB first, then propagate via Realtime to all clients.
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

  // Track WebRTC peer ID for meeting state initialization
  const [webrtcPeerId, setWebrtcPeerId] = useState<string>("");
  const [isInitialized, setIsInitialized] = useState(false);
  const [wasBannedFromDb, setWasBannedFromDb] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const initializingRef = useRef(false);
  const lastRoleRef = useRef<string | null>(null);
  const isLeavingRef = useRef(false);

  // Callback handlers using refs to prevent stale closures
  const handleParticipantJoinedState = useCallback((participant: MeetingParticipant) => {
    console.log("📊 [Sync] Participant joined:", participant.display_name, "role:", participant.role);
    toast({
      title: "Participant Joined",
      description: `${participant.display_name} joined the meeting`,
    });
  }, [toast]);

  const handleParticipantLeftState = useCallback((participantId: string) => {
    console.log("📊 [Sync] Participant left:", participantId);
  }, []);

  const handleRoleChanged = useCallback((participantId: string, newRole: MeetingRole, isLocalUser: boolean) => {
    console.log("📊 [Sync] Role changed:", participantId, "→", newRole, "isLocal:", isLocalUser);
    
    if (isLocalUser) {
      // Prevent duplicate toasts for same role
      if (lastRoleRef.current === newRole) {
        console.log("📊 [Sync] Skipping duplicate role toast");
        return;
      }
      lastRoleRef.current = newRole;
      
      const roleLabels: Record<string, string> = {
        host: "Host",
        cohost: "Co-Host", 
        participant: "Participant"
      };
      
      toast({
        title: "🎉 Role Updated!",
        description: `You are now a ${roleLabels[newRole] || newRole}`,
        duration: 5000,
      });
    }
  }, [toast]);

  const handleMeetingEnded = useCallback(() => {
    console.log("📊 [Sync] Meeting ended by host");
    toast({
      title: "Meeting Ended",
      description: "The host has ended this meeting",
      variant: "destructive",
    });
    onLeave?.();
  }, [onLeave, toast]);

  const handleBanned = useCallback(() => {
    console.log("🚫 [Sync] User was banned");
    setWasBannedFromDb(true);
    toast({
      title: "Removed from Meeting",
      description: "You have been removed by the host",
      variant: "destructive",
    });
  }, [toast]);

  // WebRTC hook for MEDIA ONLY
  const webrtc = useWebRTC({
    roomId,
    displayName,
    isHost: initialIsHost,
    enableWaitingRoom,
    onParticipantJoined: (p) => console.log("🎥 [WebRTC] Media connected:", p.displayName),
    onParticipantLeft: (peerId) => console.log("🎥 [WebRTC] Media disconnected:", peerId),
  });

  // Meeting state from Supabase - SOURCE OF TRUTH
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

  // Initialize WebRTC first to get peer ID
  const initialize = useCallback(async () => {
    if (initializingRef.current || isInitialized) {
      console.log("⚠️ [Sync] Already initializing or initialized");
      return;
    }
    initializingRef.current = true;

    try {
      console.log("🚀 [Sync] Initializing WebRTC...");
      await webrtc.initialize();
      console.log("✅ [Sync] WebRTC initialized");
    } catch (error) {
      console.error("❌ [Sync] WebRTC initialization failed:", error);
    } finally {
      initializingRef.current = false;
    }
  }, [webrtc.initialize, isInitialized]);

  // Track peer ID from WebRTC - triggers meeting state initialization
  useEffect(() => {
    if (webrtc.peerId && webrtc.peerId !== webrtcPeerId) {
      console.log("🔑 [Sync] Got WebRTC peerId:", webrtc.peerId);
      setWebrtcPeerId(webrtc.peerId);
      setIsInitialized(true);
    }
  }, [webrtc.peerId, webrtcPeerId]);

  // Sync local media state changes to Supabase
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

  // Sync media state to DB when it changes (debounced)
  useEffect(() => {
    if (isInitialized && meetingState.localParticipant) {
      const timeoutId = setTimeout(syncLocalState, 100);
      return () => clearTimeout(timeoutId);
    }
  }, [
    isInitialized,
    meetingState.localParticipant,
    webrtc.audioEnabled,
    webrtc.videoEnabled,
    webrtc.handRaised,
    webrtc.isScreenSharing,
  ]);

  // Change role - updates DB first, realtime propagates to all clients
  const changeRole = useCallback(async (participantIdOrPeerId: string, newRole: MeetingRole): Promise<boolean> => {
    // CRITICAL FIX: Use both meetingState.canManageParticipants AND initialIsHost as fallback
    const canManage = meetingState.canManageParticipants || initialIsHost;
    
    console.log("👑 [Sync] changeRole called:", {
      participantIdOrPeerId,
      newRole,
      canManage,
      canManageFromState: meetingState.canManageParticipants,
      initialIsHost,
      localRole: meetingState.localParticipant?.role,
      localParticipantId: meetingState.localParticipant?.id,
      allParticipants: meetingState.participants.map(p => ({ id: p.id, peer_id: p.peer_id, display_name: p.display_name })),
    });
    
    if (!canManage) {
      console.error("❌ [Sync] Not authorized to change roles. Local role:", meetingState.localParticipant?.role, "initialIsHost:", initialIsHost);
      toast({
        title: "Permission Denied",
        description: "Only hosts and co-hosts can change roles",
        variant: "destructive",
      });
      return false;
    }

    // CRITICAL FIX: Try to find participant by ID first, then by peer_id
    // This handles both cases where we receive a database ID or a peer ID
    let targetParticipant = meetingState.participants.find(p => p.id === participantIdOrPeerId);
    if (!targetParticipant) {
      targetParticipant = meetingState.participants.find(p => p.peer_id === participantIdOrPeerId);
      console.log("👑 [Sync] Fallback: Found participant by peer_id:", targetParticipant?.id);
    }
    
    const actualParticipantId = targetParticipant?.id || participantIdOrPeerId;
    console.log("👑 [Sync] Calling DB to change role for participant:", actualParticipantId, "to:", newRole);

    // Update DB - realtime subscription will propagate to all clients
    const success = await meetingState.changeParticipantRole(actualParticipantId, newRole);
    
    console.log("👑 [Sync] DB change role result:", success);
    
    if (success) {
      // Also notify via WebRTC for mesh awareness
      if (targetParticipant) {
        console.log("👑 [Sync] Also broadcasting role via WebRTC to peer:", targetParticipant.peer_id);
        webrtc.changeParticipantRole(targetParticipant.peer_id, newRole);
      } else {
        // If we only have a peer_id, try to broadcast directly
        console.log("👑 [Sync] Broadcasting role via WebRTC to peer (direct):", participantIdOrPeerId);
        webrtc.changeParticipantRole(participantIdOrPeerId, newRole);
      }
      
      toast({
        title: "Role Updated",
        description: `Participant is now a ${newRole === "cohost" ? "Co-Host" : newRole === "host" ? "Host" : "Participant"}`,
      });
    } else {
      console.error("❌ [Sync] Role change failed in DB");
    }
    
    return success;
  }, [meetingState.canManageParticipants, meetingState.changeParticipantRole, meetingState.participants, meetingState.localParticipant?.role, meetingState.localParticipant?.id, webrtc.changeParticipantRole, toast, initialIsHost]);

  // Ban participant - DB triggers realtime, WebRTC disconnects immediately
  const banParticipant = useCallback(async (peerId: string, reason?: string) => {
    // CRITICAL FIX: Use both meetingState.canManageParticipants AND initialIsHost as fallback
    const canManage = meetingState.canManageParticipants || initialIsHost;
    
    console.log("🚫 [Sync] banParticipant called:", {
      peerId,
      reason,
      canManage,
      canManageFromState: meetingState.canManageParticipants,
      initialIsHost,
      localRole: meetingState.localParticipant?.role,
    });
    
    if (!canManage) {
      console.error("❌ [Sync] Not authorized to ban participants. initialIsHost:", initialIsHost);
      toast({
        title: "Permission Denied",
        description: "Only hosts and co-hosts can remove participants",
        variant: "destructive",
      });
      return;
    }

    // Find DB participant by peer_id
    const participant = meetingState.participants.find(p => p.peer_id === peerId);
    console.log("🚫 [Sync] Found participant:", participant?.id, participant?.display_name);
    
    // Disconnect via WebRTC immediately
    webrtc.banParticipant(peerId, reason);
    
    // Ban in DB (triggers realtime for the banned user)
    if (participant) {
      console.log("🚫 [Sync] Calling DB to ban participant...");
      const success = await meetingState.banParticipantInDb(participant.id);
      
      if (success) {
        toast({
          title: "Participant Removed",
          description: `${participant.display_name} has been removed from the meeting`,
        });
      } else {
        console.error("❌ [Sync] DB ban failed for participant:", participant.id);
        toast({
          title: "Remove Failed",
          description: "Failed to remove participant. Please try again.",
          variant: "destructive",
        });
      }
    } else {
      console.error("❌ [Sync] Could not find participant with peerId:", peerId);
    }
  }, [meetingState.canManageParticipants, meetingState.participants, meetingState.banParticipantInDb, meetingState.localParticipant?.role, webrtc.banParticipant, toast, initialIsHost]);

  // End meeting - updates DB, realtime notifies all clients
  const endMeeting = useCallback(async () => {
    console.log("🛑 [Sync] Ending meeting...");
    isLeavingRef.current = true;
    
    await meetingState.endMeeting();
    webrtc.endSession();
    onLeave?.();
  }, [meetingState.endMeeting, webrtc.endSession, onLeave]);

  // Refresh meeting - reinitialize without page reload (available to ALL users)
  const refreshMeeting = useCallback(async () => {
    console.log("🔄 [Sync] Starting meeting refresh for user...");
    setIsRefreshing(true);

    try {
      // Step 1: Re-subscribe to realtime changes (will cleanup existing first)
      console.log("🔄 [Sync] Step 1: Re-subscribing to realtime...");
      meetingState.resubscribe();

      // Step 2: Re-fetch participants from DB
      console.log("🔄 [Sync] Step 2: Refetching participants...");
      await meetingState.fetchParticipants();

      // Step 3: Check WebRTC connection and reinitialize if needed
      console.log("🔄 [Sync] Step 3: Checking WebRTC connection...");
      if (!webrtc.isConnected) {
        console.log("🔄 [Sync] WebRTC not connected, reinitializing...");
        setWebrtcPeerId("");
        setIsInitialized(false);
        initializingRef.current = false;
        
        await new Promise(resolve => setTimeout(resolve, 100));
        await webrtc.initialize();
        console.log("✅ [Sync] WebRTC reinitialized");
      } else {
        console.log("✅ [Sync] WebRTC already connected");
      }

      toast({
        title: "Meeting Refreshed",
        description: "Successfully reconnected to the meeting",
      });

      console.log("✅ [Sync] Meeting refresh complete");
    } catch (error) {
      console.error("❌ [Sync] Meeting refresh failed:", error);
      toast({
        title: "Refresh Failed",
        description: "Could not refresh the meeting. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsRefreshing(false);
    }
  }, [webrtc.initialize, webrtc.isConnected, meetingState.fetchParticipants, meetingState.resubscribe, toast]);

  // CRITICAL: Proper leave with full cleanup
  const leave = useCallback(async () => {
    if (isLeavingRef.current) {
      console.log("⚠️ [Sync] Already leaving...");
      return;
    }
    isLeavingRef.current = true;
    
    console.log("👋 [Sync] Leaving meeting with full cleanup...");
    
    try {
      // Step 1: End WebRTC session (stops media, closes connections)
      console.log("👋 [Sync] Step 1: Ending WebRTC session...");
      webrtc.endSession();
      
      // Step 2: Leave meeting in DB (marks as disconnected, unsubscribes)
      console.log("👋 [Sync] Step 2: Leaving meeting in DB...");
      await meetingState.leaveMeeting();
      
      // Step 3: Reset local state
      setWebrtcPeerId("");
      setIsInitialized(false);
      initializingRef.current = false;
      
      console.log("✅ [Sync] Leave complete");
    } catch (error) {
      console.error("❌ [Sync] Leave error:", error);
    } finally {
      isLeavingRef.current = false;
      onLeave?.();
    }
  }, [meetingState.leaveMeeting, webrtc.endSession, onLeave]);

  // Get combined participant list - DB is source of truth for roles/state
  // WebRTC provides streams for each participant
  const getCombinedParticipants = useCallback((): Participant[] => {
    // Start with DB participants (source of truth for who is online)
    const combined: Participant[] = meetingState.participants.map(dbP => {
      // Find matching WebRTC participant for the stream by peer_id
      const webrtcP = webrtc.participants.find(p => p.peerId === dbP.peer_id);
      
      if (!webrtcP?.stream) {
        console.log("⚠️ [Sync] No WebRTC stream for DB participant:", dbP.display_name, "peer_id:", dbP.peer_id);
      }

      return {
        peerId: dbP.peer_id,
        displayName: dbP.display_name,
        audioEnabled: dbP.audio_enabled,
        videoEnabled: dbP.video_enabled,
        role: dbP.role as ParticipantRole,
        handRaised: dbP.hand_raised,
        isScreenSharing: dbP.is_screen_sharing,
        stream: webrtcP?.stream || null,
        connectionQuality: webrtcP?.connectionQuality || "good",
      };
    });

    // Also check if there are WebRTC participants that aren't in DB yet
    // This can happen during the brief period between WebRTC connection and DB record creation
    webrtc.participants.forEach(webrtcP => {
      const inDb = meetingState.participants.some(dbP => dbP.peer_id === webrtcP.peerId);
      if (!inDb && webrtcP.stream) {
        console.log("📹 [Sync] WebRTC participant not yet in DB, adding:", webrtcP.peerId);
        combined.push({
          peerId: webrtcP.peerId,
          displayName: webrtcP.displayName,
          audioEnabled: webrtcP.audioEnabled,
          videoEnabled: webrtcP.videoEnabled,
          role: webrtcP.role,
          isScreenShare: webrtcP.isScreenShare || false,
          stream: webrtcP.stream,
          connectionQuality: webrtcP.connectionQuality || "good",
        });
      }
    });

    return combined;
  }, [webrtc.participants, meetingState.participants]);

  // Effective role from DB (source of truth)
  const effectiveRole = (meetingState.localParticipant?.role as ParticipantRole) || (initialIsHost ? "host" : "participant");
  const isEffectiveHost = effectiveRole === "host";
  const isEffectiveCohost = effectiveRole === "cohost";
  const canManage = isEffectiveHost || isEffectiveCohost;

  // Combined banned state
  const isBannedCombined = webrtc.isBanned || wasBannedFromDb || meetingState.isBanned;

  return {
    // Initialization
    initialize,
    isInitialized,
    isRefreshing,
    refreshMeeting,
    
    // Loading/Error states
    isLoading: meetingState.isLoading || webrtc.isConnecting,
    error: meetingState.error || webrtc.error,
    
    // Connection state
    isConnected: webrtc.isConnected && !!meetingState.meetingRoom,
    isSubscribed: meetingState.isSubscribed,
    isBanned: isBannedCombined,
    
    // Participants (DB is source of truth, WebRTC provides streams)
    participants: getCombinedParticipants(),
    participantCount: meetingState.participants.length + 1, // +1 for self
    dbParticipants: meetingState.participants,
    
    // Local state
    localStream: webrtc.localStream,
    screenStream: webrtc.screenStream,
    peerId: webrtc.peerId,
    
    // Media state (from WebRTC)
    audioEnabled: webrtc.audioEnabled,
    videoEnabled: webrtc.videoEnabled,
    isScreenSharing: webrtc.isScreenSharing,
    handRaised: webrtc.handRaised,
    
    // Role & permissions (from DB - source of truth)
    localRole: effectiveRole,
    isHost: isEffectiveHost,
    isCohost: isEffectiveCohost,
    canManageParticipants: canManage,
    
    // Meeting state (from DB)
    meetingRoom: meetingState.meetingRoom,
    localParticipant: meetingState.localParticipant,
    
    // Chat & collaboration (from WebRTC)
    chatMessages: webrtc.chatMessages,
    whiteboardActions: webrtc.whiteboardActions,
    annotationActions: webrtc.annotationActions,
    pinnedState: webrtc.pinnedState,
    
    // Waiting room (from WebRTC)
    waitingParticipants: webrtc.waitingParticipants,
    isInWaitingRoom: webrtc.isInWaitingRoom,
    isAdmitted: webrtc.isAdmitted,
    waitingRoomDenied: webrtc.waitingRoomDenied,
    
    // Breakout rooms (from WebRTC)
    breakoutConfig: webrtc.breakoutConfig,
    assignedBreakoutRoom: webrtc.assignedBreakoutRoom,
    isInBreakoutRoom: webrtc.isInBreakoutRoom,
    breakoutBroadcastMessage: webrtc.breakoutBroadcastMessage,
    
    // Actions - Media (WebRTC)
    toggleAudio: webrtc.toggleAudio,
    toggleVideo: webrtc.toggleVideo,
    startScreenShare: webrtc.startScreenShare,
    stopScreenShare: webrtc.stopScreenShare,
    toggleHandRaised: webrtc.toggleHandRaised,
    
    // Actions - Chat & Collaboration (WebRTC)
    sendMessage: webrtc.sendMessage,
    sendWhiteboardAction: webrtc.sendWhiteboardAction,
    sendAnnotationAction: webrtc.sendAnnotationAction,
    broadcastPinState: webrtc.broadcastPinState,
    
    // Actions - Host controls (DB + WebRTC)
    changeRole,
    banParticipant,
    muteAllParticipants: webrtc.muteAllParticipants,
    
    // Actions - Waiting room (WebRTC)
    admitParticipant: webrtc.admitParticipant,
    denyParticipant: webrtc.denyParticipant,
    admitAllParticipants: webrtc.admitAllParticipants,
    
    // Actions - Breakout rooms (WebRTC)
    startBreakoutRooms: webrtc.startBreakoutRooms,
    endBreakoutRooms: webrtc.endBreakoutRooms,
    broadcastToBreakoutRooms: webrtc.broadcastToBreakoutRooms,
    joinBreakoutRoom: webrtc.joinBreakoutRoom,
    returnToMainRoom: webrtc.returnToMainRoom,
    clearBreakoutBroadcast: webrtc.clearBreakoutBroadcast,
    
    // Actions - Session (DB + WebRTC)
    endMeeting,
    leave,
  };
};

export default useSyncedMeeting;
