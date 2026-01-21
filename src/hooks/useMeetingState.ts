import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { RealtimeChannel, RealtimePostgresChangesPayload } from "@supabase/supabase-js";

export type MeetingRole = "host" | "cohost" | "participant";

export interface MeetingParticipant {
  id: string;
  room_id: string;
  user_id: string;
  profile_id: string | null;
  peer_id: string;
  display_name: string;
  role: MeetingRole;
  audio_enabled: boolean;
  video_enabled: boolean;
  hand_raised: boolean;
  is_screen_sharing: boolean;
  is_connected: boolean;
  joined_at: string;
  last_seen_at: string;
}

export interface MeetingRoom {
  id: string;
  live_class_id: string | null;
  host_id: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface UseMeetingStateProps {
  roomId: string;
  userId: string;
  displayName: string;
  isHost: boolean;
  peerId: string;
  onParticipantJoined?: (participant: MeetingParticipant) => void;
  onParticipantLeft?: (participantId: string) => void;
  onRoleChanged?: (participantId: string, newRole: MeetingRole, isLocalUser: boolean) => void;
  onMeetingEnded?: () => void;
  onBanned?: () => void;
}

const STORAGE_KEY_PREFIX = "meeting_session_";

export const useMeetingState = ({
  roomId,
  userId,
  displayName,
  isHost,
  peerId,
  onParticipantJoined,
  onParticipantLeft,
  onRoleChanged,
  onMeetingEnded,
  onBanned,
}: UseMeetingStateProps) => {
  const [meetingRoom, setMeetingRoom] = useState<MeetingRoom | null>(null);
  const [participants, setParticipants] = useState<MeetingParticipant[]>([]);
  const [localParticipant, setLocalParticipant] = useState<MeetingParticipant | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isBanned, setIsBanned] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  
  const channelRef = useRef<RealtimeChannel | null>(null);
  const heartbeatIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const myParticipantIdRef = useRef<string | null>(null);
  const isInitializedRef = useRef(false);
  
  // Store callbacks in refs to avoid stale closures in realtime handlers
  const onParticipantJoinedRef = useRef(onParticipantJoined);
  const onParticipantLeftRef = useRef(onParticipantLeft);
  const onRoleChangedRef = useRef(onRoleChanged);
  const onMeetingEndedRef = useRef(onMeetingEnded);
  const onBannedRef = useRef(onBanned);
  
  // Update refs when callbacks change
  useEffect(() => {
    onParticipantJoinedRef.current = onParticipantJoined;
    onParticipantLeftRef.current = onParticipantLeft;
    onRoleChangedRef.current = onRoleChanged;
    onMeetingEndedRef.current = onMeetingEnded;
    onBannedRef.current = onBanned;
  }, [onParticipantJoined, onParticipantLeft, onRoleChanged, onMeetingEnded, onBanned]);

  // Get session from localStorage for refresh persistence
  const getStoredSession = useCallback(() => {
    try {
      const stored = localStorage.getItem(`${STORAGE_KEY_PREFIX}${roomId}`);
      if (stored) {
        const session = JSON.parse(stored);
        // Check if session is still valid (within last 30 minutes)
        if (Date.now() - session.timestamp < 30 * 60 * 1000) {
          return session;
        }
        // Clear expired session
        localStorage.removeItem(`${STORAGE_KEY_PREFIX}${roomId}`);
      }
    } catch (e) {
      console.error("Error reading stored session:", e);
    }
    return null;
  }, [roomId]);

  // Store session for refresh persistence
  const storeSession = useCallback((participantId: string, role: MeetingRole) => {
    try {
      localStorage.setItem(`${STORAGE_KEY_PREFIX}${roomId}`, JSON.stringify({
        participantId,
        role,
        peerId,
        userId,
        timestamp: Date.now(),
      }));
      console.log("💾 Session stored:", { participantId, role });
    } catch (e) {
      console.error("Error storing session:", e);
    }
  }, [roomId, peerId, userId]);

  // Clear stored session
  const clearStoredSession = useCallback(() => {
    try {
      localStorage.removeItem(`${STORAGE_KEY_PREFIX}${roomId}`);
      console.log("🗑️ Session cleared");
    } catch (e) {
      console.error("Error clearing session:", e);
    }
  }, [roomId]);

  // Handle realtime participant changes
  const handleParticipantChange = useCallback((
    payload: RealtimePostgresChangesPayload<MeetingParticipant>
  ) => {
    console.log("🔄 [Realtime] Participant change:", payload.eventType, payload);

    if (payload.eventType === "INSERT") {
      const newParticipant = payload.new as MeetingParticipant;
      
      setParticipants((prev) => {
        // Avoid duplicates
        if (prev.some((p) => p.id === newParticipant.id)) {
          console.log("🔄 [Realtime] Skipping duplicate INSERT");
          return prev;
        }
        console.log("➕ [Realtime] Adding participant:", newParticipant.display_name);
        return [...prev, newParticipant];
      });
      
      // Notify if not self
      if (newParticipant.user_id !== userId) {
        onParticipantJoinedRef.current?.(newParticipant);
      }
    } 
    else if (payload.eventType === "UPDATE") {
      const updated = payload.new as MeetingParticipant;
      const old = payload.old as Partial<MeetingParticipant>;

      console.log("📝 [Realtime] UPDATE received:", {
        id: updated.id,
        display_name: updated.display_name,
        role: updated.role,
        oldRole: old.role,
        is_connected: updated.is_connected,
        user_id: updated.user_id,
        isMe: updated.user_id === userId,
      });

      // Check for role change
      if (old.role && old.role !== updated.role) {
        const isLocalUser = updated.user_id === userId;
        console.log("👑 [Realtime] ROLE CHANGED:", old.role, "→", updated.role, "isLocal:", isLocalUser);
        onRoleChangedRef.current?.(updated.id, updated.role, isLocalUser);
      }

      // Update local participant if it's us
      if (updated.user_id === userId) {
        console.log("📊 [Realtime] Updating LOCAL participant state:", updated.role);
        setLocalParticipant(updated);
        storeSession(updated.id, updated.role);
        
        // Check if we were banned (disconnected by someone else)
        if (!updated.is_connected && old.is_connected) {
          console.log("🚫 [Realtime] We were disconnected - banned!");
          setIsBanned(true);
          clearStoredSession();
          onBannedRef.current?.();
          return;
        }
      }

      // Update participants list
      setParticipants((prev) => {
        if (!updated.is_connected) {
          // Remove disconnected participant
          console.log("➖ [Realtime] Removing disconnected participant:", updated.display_name);
          if (updated.user_id !== userId) {
            onParticipantLeftRef.current?.(updated.id);
          }
          return prev.filter((p) => p.id !== updated.id);
        }
        // Update existing participant
        return prev.map((p) => p.id === updated.id ? updated : p);
      });
    } 
    else if (payload.eventType === "DELETE") {
      const deleted = payload.old as MeetingParticipant;
      console.log("🗑️ [Realtime] DELETE received:", deleted.id, deleted.display_name);
      
      // Check if WE were deleted (banned)
      if (deleted.user_id === userId) {
        console.log("🚫 [Realtime] Our record was DELETED - we were banned!");
        setIsBanned(true);
        clearStoredSession();
        onBannedRef.current?.();
        return;
      }
      
      // Remove from list
      setParticipants((prev) => prev.filter((p) => p.id !== deleted.id));
      onParticipantLeftRef.current?.(deleted.id);
    }
  }, [userId, storeSession, clearStoredSession]);

  // Handle realtime room changes
  const handleRoomChange = useCallback((
    payload: RealtimePostgresChangesPayload<MeetingRoom>
  ) => {
    console.log("🔄 [Realtime] Room change:", payload.eventType, payload);
    
    if (payload.eventType === "UPDATE") {
      const updated = payload.new as MeetingRoom;
      setMeetingRoom(updated);

      // Meeting ended check
      if (!updated.is_active) {
        console.log("🛑 [Realtime] Meeting ended!");
        clearStoredSession();
        onMeetingEndedRef.current?.();
      }
    }
  }, [clearStoredSession]);

  // Subscribe to realtime changes - CRITICAL: must be stable function
  const subscribeToChanges = useCallback(() => {
    // Cleanup existing subscription
    if (channelRef.current) {
      console.log("🔌 [Realtime] Cleaning up existing subscription");
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }

    console.log("🔌 [Realtime] Creating new subscription for room:", roomId);

    const channel = supabase
      .channel(`meeting-realtime-${roomId}-${Date.now()}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "meeting_participants",
          filter: `room_id=eq.${roomId}`,
        },
        (payload) => handleParticipantChange(payload as RealtimePostgresChangesPayload<MeetingParticipant>)
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "meeting_rooms",
          filter: `id=eq.${roomId}`,
        },
        (payload) => handleRoomChange(payload as RealtimePostgresChangesPayload<MeetingRoom>)
      );

    // Subscribe with status tracking
    channel.subscribe((status) => {
      console.log("🔌 [Realtime] Subscription status:", status);
      if (status === "SUBSCRIBED") {
        console.log("✅ [Realtime] Successfully subscribed to room:", roomId);
        setIsSubscribed(true);
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        console.error("❌ [Realtime] Subscription failed:", status);
        setIsSubscribed(false);
        // Retry after delay
        setTimeout(() => {
          if (!channelRef.current) {
            subscribeToChanges();
          }
        }, 3000);
      }
    });

    channelRef.current = channel;
  }, [roomId, handleParticipantChange, handleRoomChange]);

  // Fetch all participants
  const fetchParticipants = useCallback(async () => {
    console.log("📥 Fetching participants for room:", roomId);
    const { data, error } = await supabase
      .from("meeting_participants")
      .select("*")
      .eq("room_id", roomId)
      .eq("is_connected", true);

    if (!error && data) {
      console.log("📥 Fetched", data.length, "participants");
      setParticipants(data as MeetingParticipant[]);
      
      // Also update local participant if found
      const myParticipant = data.find(p => p.user_id === userId);
      if (myParticipant) {
        setLocalParticipant(myParticipant as MeetingParticipant);
      }
    } else {
      console.error("Failed to fetch participants:", error);
    }
  }, [roomId, userId]);

  // Create or join meeting room
  const initializeMeeting = useCallback(async () => {
    if (isInitializedRef.current) {
      console.log("⚠️ Meeting already initialized");
      return meetingRoom;
    }
    
    setIsLoading(true);
    setError(null);

    try {
      console.log("🚀 Initializing meeting:", { roomId, userId, isHost, peerId });
      
      // Check if room exists
      const { data: existingRoom, error: roomError } = await supabase
        .from("meeting_rooms")
        .select("*")
        .eq("id", roomId)
        .eq("is_active", true)
        .maybeSingle();

      if (roomError) throw roomError;

      let room: MeetingRoom;

      if (existingRoom) {
        console.log("✅ Found existing room");
        room = existingRoom as MeetingRoom;
      } else if (isHost) {
        console.log("🏠 Creating new room as host");
        const { data: newRoom, error: createError } = await supabase
          .from("meeting_rooms")
          .insert({
            id: roomId,
            host_id: userId,
            is_active: true,
          })
          .select()
          .single();

        if (createError) throw createError;
        room = newRoom as MeetingRoom;
      } else {
        setError("Meeting has not started yet. Please wait for the host.");
        setIsLoading(false);
        return null;
      }

      setMeetingRoom(room);

      // Check for existing session (refresh case)
      const storedSession = getStoredSession();
      let participantRole: MeetingRole = isHost ? "host" : "participant";
      
      if (storedSession && storedSession.userId === userId) {
        console.log("🔄 Found stored session, attempting to restore");
        
        // Try to restore existing participant record
        const { data: existingParticipant } = await supabase
          .from("meeting_participants")
          .select("*")
          .eq("room_id", roomId)
          .eq("user_id", userId)
          .maybeSingle();

        if (existingParticipant) {
          console.log("✅ Restoring existing participant with role:", existingParticipant.role);
          
          // Update with new peer_id and mark as connected
          const { data: updated, error: updateError } = await supabase
            .from("meeting_participants")
            .update({
              peer_id: peerId,
              is_connected: true,
              last_seen_at: new Date().toISOString(),
            })
            .eq("id", existingParticipant.id)
            .select()
            .single();

          if (!updateError && updated) {
            myParticipantIdRef.current = updated.id;
            setLocalParticipant(updated as MeetingParticipant);
            storeSession(updated.id, updated.role as MeetingRole);
            isInitializedRef.current = true;
            setIsLoading(false);
            return room;
          }
        }
      }

      // Check if we already have a participant record (same user rejoining)
      const { data: existingParticipant } = await supabase
        .from("meeting_participants")
        .select("*")
        .eq("room_id", roomId)
        .eq("user_id", userId)
        .maybeSingle();

      if (existingParticipant) {
        console.log("🔄 Found existing participant record, updating");
        participantRole = existingParticipant.role as MeetingRole;
        
        const { data: updated, error: updateError } = await supabase
          .from("meeting_participants")
          .update({
            peer_id: peerId,
            is_connected: true,
            display_name: displayName,
            last_seen_at: new Date().toISOString(),
          })
          .eq("id", existingParticipant.id)
          .select()
          .single();

        if (!updateError && updated) {
          myParticipantIdRef.current = updated.id;
          setLocalParticipant(updated as MeetingParticipant);
          storeSession(updated.id, updated.role as MeetingRole);
          isInitializedRef.current = true;
          setIsLoading(false);
          return room;
        }
      }

      // Create new participant record
      console.log("➕ Creating new participant with role:", participantRole);
      const { data: newParticipant, error: participantError } = await supabase
        .from("meeting_participants")
        .insert({
          room_id: roomId,
          user_id: userId,
          peer_id: peerId,
          display_name: displayName,
          role: participantRole,
          audio_enabled: true,
          video_enabled: true,
          is_connected: true,
        })
        .select()
        .single();

      if (participantError) {
        console.error("Failed to create participant:", participantError);
        throw participantError;
      }
      
      myParticipantIdRef.current = newParticipant.id;
      setLocalParticipant(newParticipant as MeetingParticipant);
      storeSession(newParticipant.id, participantRole);
      isInitializedRef.current = true;
      setIsLoading(false);
      return room;
    } catch (err: any) {
      console.error("Error initializing meeting:", err);
      setError(err.message || "Failed to join meeting");
      setIsLoading(false);
      return null;
    }
  }, [roomId, userId, displayName, isHost, peerId, getStoredSession, storeSession, meetingRoom]);

  // Update local participant state in database
  const updateLocalState = useCallback(async (updates: Partial<MeetingParticipant>) => {
    if (!myParticipantIdRef.current) {
      console.warn("Cannot update local state: no participant ID");
      return;
    }

    const { data, error } = await supabase
      .from("meeting_participants")
      .update({
        ...updates,
        last_seen_at: new Date().toISOString(),
      })
      .eq("id", myParticipantIdRef.current)
      .select()
      .single();

    if (!error && data) {
      console.log("📝 Local state updated:", updates);
      setLocalParticipant(data as MeetingParticipant);
    }
  }, []);

  // Change participant role (host/cohost only)
  const changeParticipantRole = useCallback(async (participantId: string, newRole: MeetingRole) => {
    if (!localParticipant) return false;
    if (localParticipant.role !== "host" && localParticipant.role !== "cohost") {
      console.warn("Only host/cohost can change roles");
      return false;
    }

    console.log("👑 [DB] Changing role for participant:", participantId, "to:", newRole);
    
    const { error, data } = await supabase
      .from("meeting_participants")
      .update({ role: newRole })
      .eq("id", participantId)
      .select()
      .single();

    if (!error && data) {
      console.log("✅ [DB] Role updated successfully, realtime will propagate");
      return true;
    } else {
      console.error("❌ [DB] Role update failed:", error);
      return false;
    }
  }, [localParticipant]);

  // Ban a participant (host/cohost only)
  const banParticipantInDb = useCallback(async (participantId: string) => {
    if (!localParticipant) return false;
    if (localParticipant.role !== "host" && localParticipant.role !== "cohost") {
      console.warn("Only host/cohost can ban participants");
      return false;
    }

    console.log("🚫 [DB] Banning participant:", participantId);
    
    // First mark as disconnected (triggers UPDATE event for the user)
    const { error: updateError } = await supabase
      .from("meeting_participants")
      .update({ is_connected: false })
      .eq("id", participantId);

    if (updateError) {
      console.error("Failed to disconnect participant:", updateError);
      return false;
    }

    // Then delete the record (triggers DELETE event)
    const { error: deleteError } = await supabase
      .from("meeting_participants")
      .delete()
      .eq("id", participantId);

    if (!deleteError) {
      console.log("✅ [DB] Participant banned and removed");
    }

    return !deleteError;
  }, [localParticipant]);

  // End meeting (host only)
  const endMeeting = useCallback(async () => {
    if (!localParticipant || localParticipant.role !== "host") {
      console.warn("Only host can end meeting");
      return false;
    }

    console.log("🛑 Ending meeting");

    // Mark room as inactive (triggers realtime event for all)
    const { error: roomError } = await supabase
      .from("meeting_rooms")
      .update({ is_active: false })
      .eq("id", roomId);

    // Mark all participants as disconnected
    await supabase
      .from("meeting_participants")
      .update({ is_connected: false })
      .eq("room_id", roomId);

    clearStoredSession();
    return !roomError;
  }, [localParticipant, roomId, clearStoredSession]);

  // Leave meeting
  const leaveMeeting = useCallback(async () => {
    if (!myParticipantIdRef.current) return;

    console.log("👋 Leaving meeting");

    await supabase
      .from("meeting_participants")
      .update({ is_connected: false })
      .eq("id", myParticipantIdRef.current);

    clearStoredSession();
  }, [clearStoredSession]);

  // Heartbeat to keep connection alive
  const startHeartbeat = useCallback(() => {
    if (heartbeatIntervalRef.current) {
      clearInterval(heartbeatIntervalRef.current);
    }

    heartbeatIntervalRef.current = setInterval(async () => {
      if (myParticipantIdRef.current) {
        await supabase
          .from("meeting_participants")
          .update({ last_seen_at: new Date().toISOString() })
          .eq("id", myParticipantIdRef.current);
      }
    }, 15000); // Every 15 seconds
  }, []);

  // Initialize on mount when we have required data
  useEffect(() => {
    if (!roomId || !userId || !peerId) {
      console.log("⏳ Waiting for required data:", { roomId: !!roomId, userId: !!userId, peerId: !!peerId });
      return;
    }

    const init = async () => {
      console.log("🚀 Starting initialization...");
      const room = await initializeMeeting();
      if (room) {
        await fetchParticipants();
        subscribeToChanges();
        startHeartbeat();
      }
    };

    init();

    return () => {
      console.log("🧹 Cleaning up meeting state");
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
      if (heartbeatIntervalRef.current) {
        clearInterval(heartbeatIntervalRef.current);
      }
      // Reset initialization flag on cleanup
      isInitializedRef.current = false;
    };
  }, [roomId, userId, peerId, initializeMeeting, fetchParticipants, subscribeToChanges, startHeartbeat]);

  // Handle page unload - use beacon to update last_seen
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (myParticipantIdRef.current) {
        // Use sendBeacon for reliable delivery on page close
        const url = `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/meeting_participants?id=eq.${myParticipantIdRef.current}`;
        const headers = {
          "Content-Type": "application/json",
          "apikey": import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          "Authorization": `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          "Prefer": "return=minimal",
        };
        const body = JSON.stringify({ last_seen_at: new Date().toISOString() });
        
        // sendBeacon doesn't support headers directly, use fetch with keepalive
        fetch(url, {
          method: "PATCH",
          headers,
          body,
          keepalive: true,
        }).catch(() => {});
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

  return {
    // State
    meetingRoom,
    participants,
    localParticipant,
    isLoading,
    error,
    isBanned,
    isSubscribed,
    isHost: localParticipant?.role === "host",
    isCohost: localParticipant?.role === "cohost",
    canManageParticipants: localParticipant?.role === "host" || localParticipant?.role === "cohost",

    // Actions
    updateLocalState,
    changeParticipantRole,
    banParticipantInDb,
    endMeeting,
    leaveMeeting,
    fetchParticipants,
  };
};

export default useMeetingState;
