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
const HEARTBEAT_INTERVAL = 10000; // 10 seconds
const STALE_THRESHOLD = 30000; // 30 seconds - participant is stale if last_seen > this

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
  const staleCheckIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const myParticipantIdRef = useRef<string | null>(null);
  const isInitializedRef = useRef(false);
  const isCleaningUpRef = useRef(false);
  const subscriptionIdRef = useRef<string>(`${Date.now()}-${Math.random().toString(36).substring(2, 8)}`);
  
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

  // CRITICAL: Cleanup function that properly removes participant
  const cleanupParticipant = useCallback(async (deleteRow = false) => {
    if (isCleaningUpRef.current) {
      console.log("⚠️ [Cleanup] Already cleaning up, skipping...");
      return;
    }
    isCleaningUpRef.current = true;

    const participantId = myParticipantIdRef.current;
    console.log("🧹 [Cleanup] Cleaning up participant:", participantId, "deleteRow:", deleteRow);

    if (participantId) {
      try {
        if (deleteRow) {
          // Delete the row entirely (for permanent leave)
          const { error } = await supabase
            .from("meeting_participants")
            .delete()
            .eq("id", participantId);
          
          if (error) {
            console.error("❌ [Cleanup] Failed to delete participant:", error);
          } else {
            console.log("✅ [Cleanup] Participant deleted from DB");
          }
        } else {
          // Just mark as disconnected (for temporary disconnect/refresh)
          const { error } = await supabase
            .from("meeting_participants")
            .update({ is_connected: false })
            .eq("id", participantId);
          
          if (error) {
            console.error("❌ [Cleanup] Failed to mark participant as disconnected:", error);
          } else {
            console.log("✅ [Cleanup] Participant marked as disconnected");
          }
        }
      } catch (err) {
        console.error("❌ [Cleanup] Exception:", err);
      }
    }

    isCleaningUpRef.current = false;
  }, []);

  // Handle realtime participant changes - SINGLE SOURCE OF TRUTH
  const handleParticipantChange = useCallback((
    payload: RealtimePostgresChangesPayload<MeetingParticipant>
  ) => {
    console.log("🔄 [Realtime] Participant change:", payload.eventType, payload);

    if (payload.eventType === "INSERT") {
      const newParticipant = payload.new as MeetingParticipant;
      
      // Only add if connected
      if (!newParticipant.is_connected) {
        console.log("🔄 [Realtime] Skipping INSERT for disconnected participant");
        return;
      }
      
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

      // Update participants list based on connection status
      setParticipants((prev) => {
        if (!updated.is_connected) {
          // CRITICAL: Remove disconnected participant immediately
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
      
      // CRITICAL: Remove from list immediately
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

  // CRITICAL: Unsubscribe from realtime - must be called before resubscribe
  const unsubscribeFromChanges = useCallback(() => {
    if (channelRef.current) {
      console.log("🔌 [Realtime] Unsubscribing from channel:", subscriptionIdRef.current);
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
      setIsSubscribed(false);
    }
  }, []);

  // Subscribe to realtime changes - MUST BE SINGLE SUBSCRIPTION
  const subscribeToChanges = useCallback(() => {
    // CRITICAL: Always cleanup existing subscription first
    unsubscribeFromChanges();

    // Generate new subscription ID
    subscriptionIdRef.current = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
    
    console.log("🔌 [Realtime] Creating new subscription:", subscriptionIdRef.current, "for room:", roomId);

    const channel = supabase
      .channel(`meeting-${roomId}-${subscriptionIdRef.current}`)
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
      console.log("🔌 [Realtime] Subscription status:", status, "subId:", subscriptionIdRef.current);
      if (status === "SUBSCRIBED") {
        console.log("✅ [Realtime] Successfully subscribed to room:", roomId);
        setIsSubscribed(true);
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        console.error("❌ [Realtime] Subscription failed:", status);
        setIsSubscribed(false);
        // Retry after delay - but only if we haven't been replaced
        const currentSubId = subscriptionIdRef.current;
        setTimeout(() => {
          if (subscriptionIdRef.current === currentSubId && !channelRef.current) {
            console.log("🔄 [Realtime] Retrying subscription...");
            subscribeToChanges();
          }
        }, 3000);
      }
    });

    channelRef.current = channel;
  }, [roomId, handleParticipantChange, handleRoomChange, unsubscribeFromChanges]);

  // Fetch all CONNECTED participants from database
  const fetchParticipants = useCallback(async () => {
    console.log("📥 Fetching participants for room:", roomId);
    const { data, error } = await supabase
      .from("meeting_participants")
      .select("*")
      .eq("room_id", roomId)
      .eq("is_connected", true);

    if (!error && data) {
      console.log("📥 Fetched", data.length, "connected participants");
      
      // Filter out stale participants (last_seen too old)
      const now = Date.now();
      const activeParticipants = data.filter(p => {
        const lastSeen = new Date(p.last_seen_at).getTime();
        const isStale = (now - lastSeen) > STALE_THRESHOLD;
        if (isStale) {
          console.log("⚠️ [Fetch] Filtering out stale participant:", p.display_name, "last seen:", new Date(lastSeen).toISOString());
        }
        return !isStale;
      });
      
      setParticipants(activeParticipants as MeetingParticipant[]);
      
      // Also update local participant if found
      const myParticipant = activeParticipants.find(p => p.user_id === userId);
      if (myParticipant) {
        setLocalParticipant(myParticipant as MeetingParticipant);
      }
    } else {
      console.error("Failed to fetch participants:", error);
    }
  }, [roomId, userId]);

  // Check for stale participants and clean them up
  const checkStaleParticipants = useCallback(async () => {
    if (!isHost && localParticipant?.role !== "host" && localParticipant?.role !== "cohost") {
      return; // Only hosts/cohosts should clean up stale participants
    }

    const now = new Date();
    const staleThreshold = new Date(now.getTime() - STALE_THRESHOLD);

    console.log("🔍 [Stale Check] Checking for stale participants, threshold:", staleThreshold.toISOString());

    // Update stale participants to disconnected
    const { data, error } = await supabase
      .from("meeting_participants")
      .update({ is_connected: false })
      .eq("room_id", roomId)
      .eq("is_connected", true)
      .lt("last_seen_at", staleThreshold.toISOString())
      .select();

    if (!error && data && data.length > 0) {
      console.log("🧹 [Stale Check] Marked", data.length, "stale participants as disconnected:", data.map(p => p.display_name));
    }
  }, [roomId, isHost, localParticipant?.role]);

  // Create or join meeting room
  const initializeMeeting = useCallback(async () => {
    if (isInitializedRef.current) {
      console.log("⚠️ Meeting already initialized, skipping...");
      return meetingRoom;
    }
    
    setIsLoading(true);
    setError(null);
    isCleaningUpRef.current = false;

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

      // Check for existing participant record (same user rejoining after refresh)
      const { data: existingParticipant } = await supabase
        .from("meeting_participants")
        .select("*")
        .eq("room_id", roomId)
        .eq("user_id", userId)
        .maybeSingle();

      let participantRole: MeetingRole = isHost ? "host" : "participant";

      if (existingParticipant) {
        console.log("🔄 Found existing participant record, updating with new peer_id");
        participantRole = existingParticipant.role as MeetingRole;
        
        // Update existing record with new peer_id and mark as connected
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
        } else {
          console.error("Failed to update existing participant:", updateError);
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
          last_seen_at: new Date().toISOString(),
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
  }, [roomId, userId, displayName, isHost, peerId, storeSession, meetingRoom]);

  // Update local participant state in database
  const updateLocalState = useCallback(async (updates: Partial<MeetingParticipant>) => {
    if (!myParticipantIdRef.current) {
      console.warn("⚠️ [DB] Cannot update local state: no participant ID");
      return false;
    }

    console.log("📝 [DB] Updating local state:", updates);

    try {
      const { data, error, status } = await supabase
        .from("meeting_participants")
        .update({
          ...updates,
          last_seen_at: new Date().toISOString(),
        })
        .eq("id", myParticipantIdRef.current)
        .select()
        .single();

      if (error) {
        console.error("❌ [DB] Local state update FAILED:", {
          error,
          status,
          code: error.code,
          message: error.message,
          details: error.details,
        });
        return false;
      }

      if (data) {
        console.log("✅ [DB] Local state updated successfully");
        setLocalParticipant(data as MeetingParticipant);
        return true;
      }
      return false;
    } catch (err) {
      console.error("❌ [DB] Local state update EXCEPTION:", err);
      return false;
    }
  }, []);

  // Change participant role (host/cohost only)
  const changeParticipantRole = useCallback(async (participantIdOrPeerId: string, newRole: MeetingRole) => {
    console.log("👑 [DB] Attempting role change:", { participantIdOrPeerId, newRole, localRole: localParticipant?.role, isHostProp: isHost });
    
    // CRITICAL FIX: Use either localParticipant.role OR isHost prop as fallback
    // This handles the race condition where localParticipant may not be set yet
    const effectiveRole = localParticipant?.role || (isHost ? "host" : "participant");
    const canManage = effectiveRole === "host" || effectiveRole === "cohost";
    
    console.log("👑 [DB] Permission check:", { effectiveRole, canManage, localParticipantRole: localParticipant?.role, isHostProp: isHost });
    
    if (!canManage) {
      console.error("❌ [DB] Role change FAILED: Not authorized (effectiveRole:", effectiveRole, ")");
      return false;
    }

    // CRITICAL FIX: Try to find the actual participant ID
    // The incoming value might be a database ID or a peer_id
    let actualParticipantId = participantIdOrPeerId;
    
    // Check if it's a peer_id (not a UUID format)
    const isUuidFormat = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(participantIdOrPeerId);
    
    if (!isUuidFormat) {
      // It's likely a peer_id, find the actual database ID
      const participant = participants.find(p => p.peer_id === participantIdOrPeerId);
      if (participant) {
        actualParticipantId = participant.id;
        console.log("👑 [DB] Resolved peer_id to participant ID:", actualParticipantId);
      } else {
        console.error("❌ [DB] Could not find participant with peer_id:", participantIdOrPeerId);
        console.log("👑 [DB] Available participants:", participants.map(p => ({ id: p.id, peer_id: p.peer_id, display_name: p.display_name })));
        return false;
      }
    }

    try {
      console.log("👑 [DB] Executing UPDATE query for participant:", actualParticipantId, "→", newRole);
      
      const { error, data, status } = await supabase
        .from("meeting_participants")
        .update({ role: newRole })
        .eq("id", actualParticipantId)
        .select()
        .single();

      if (error) {
        console.error("❌ [DB] Role change UPDATE FAILED:", {
          error,
          status,
          code: error.code,
          message: error.message,
          details: error.details,
          hint: error.hint,
        });
        return false;
      }

      if (data) {
        console.log("✅ [DB] Role change SUCCESS! Realtime will propagate:", {
          id: data.id,
          display_name: data.display_name,
          newRole: data.role,
        });
        return true;
      }
      
      console.warn("⚠️ [DB] Role change: No data returned");
      return false;
    } catch (err) {
      console.error("❌ [DB] Role change EXCEPTION:", err);
      return false;
    }
  }, [localParticipant, isHost, participants]);

  // Ban a participant (host/cohost only) - marks as disconnected then deletes
  const banParticipantInDb = useCallback(async (participantId: string) => {
    console.log("🚫 [DB] Attempting to ban participant:", participantId, "localRole:", localParticipant?.role, "isHostProp:", isHost);
    
    // CRITICAL FIX: Use either localParticipant.role OR isHost prop as fallback
    const effectiveRole = localParticipant?.role || (isHost ? "host" : "participant");
    const canManage = effectiveRole === "host" || effectiveRole === "cohost";
    
    console.log("🚫 [DB] Permission check:", { effectiveRole, canManage });
    
    if (!canManage) {
      console.error("❌ [DB] Ban FAILED: Not authorized (effectiveRole:", effectiveRole, ")");
      return false;
    }

    try {
      // Step 1: Mark as disconnected (triggers UPDATE event for the user)
      console.log("🚫 [DB] Step 1: Marking participant as disconnected");
      const { error: updateError, status: updateStatus } = await supabase
        .from("meeting_participants")
        .update({ is_connected: false })
        .eq("id", participantId);

      if (updateError) {
        console.error("❌ [DB] Ban Step 1 FAILED:", {
          error: updateError,
          status: updateStatus,
          code: updateError.code,
          message: updateError.message,
        });
        return false;
      }
      console.log("✅ [DB] Step 1 SUCCESS: Participant marked as disconnected");

      // Step 2: Delete the record (triggers DELETE event)
      console.log("🚫 [DB] Step 2: Deleting participant record");
      const { error: deleteError, status: deleteStatus } = await supabase
        .from("meeting_participants")
        .delete()
        .eq("id", participantId);

      if (deleteError) {
        console.error("❌ [DB] Ban Step 2 FAILED:", {
          error: deleteError,
          status: deleteStatus,
          code: deleteError.code,
          message: deleteError.message,
        });
        return false;
      }

      console.log("✅ [DB] Ban SUCCESS: Participant banned and removed, realtime will notify");
      return true;
    } catch (err) {
      console.error("❌ [DB] Ban EXCEPTION:", err);
      return false;
    }
  }, [localParticipant, isHost]);

  // End meeting (host only)
  const endMeeting = useCallback(async () => {
    console.log("🛑 [DB] Attempting to end meeting, localRole:", localParticipant?.role);
    
    if (!localParticipant || localParticipant.role !== "host") {
      console.error("❌ [DB] End meeting FAILED: Not host (role:", localParticipant?.role, ")");
      return false;
    }

    try {
      // Step 1: Mark all participants as disconnected
      console.log("🛑 [DB] Step 1: Disconnecting all participants");
      const { error: participantsError } = await supabase
        .from("meeting_participants")
        .update({ is_connected: false })
        .eq("room_id", roomId);

      if (participantsError) {
        console.error("⚠️ [DB] End meeting Step 1 WARNING:", participantsError);
      } else {
        console.log("✅ [DB] Step 1 SUCCESS: All participants disconnected");
      }

      // Step 2: Mark room as inactive (triggers realtime event for all)
      console.log("🛑 [DB] Step 2: Marking room as inactive");
      const { error: roomError, status: roomStatus } = await supabase
        .from("meeting_rooms")
        .update({ is_active: false })
        .eq("id", roomId);

      if (roomError) {
        console.error("❌ [DB] End meeting Step 2 FAILED:", {
          error: roomError,
          status: roomStatus,
          code: roomError.code,
          message: roomError.message,
        });
        return false;
      }
      console.log("✅ [DB] Step 2 SUCCESS: Room marked as inactive");

      clearStoredSession();
      console.log("✅ [DB] End meeting SUCCESS: Realtime will notify all clients");
      return true;
    } catch (err) {
      console.error("❌ [DB] End meeting EXCEPTION:", err);
      return false;
    }
  }, [localParticipant, roomId, clearStoredSession]);

  // Leave meeting - marks participant as disconnected
  const leaveMeeting = useCallback(async () => {
    console.log("👋 Leaving meeting, participant:", myParticipantIdRef.current);

    // Stop heartbeat immediately
    if (heartbeatIntervalRef.current) {
      clearInterval(heartbeatIntervalRef.current);
      heartbeatIntervalRef.current = null;
    }
    
    // Stop stale check
    if (staleCheckIntervalRef.current) {
      clearInterval(staleCheckIntervalRef.current);
      staleCheckIntervalRef.current = null;
    }

    // Unsubscribe from realtime
    unsubscribeFromChanges();

    // Update database - mark as disconnected
    await cleanupParticipant(false);

    clearStoredSession();
    myParticipantIdRef.current = null;
    isInitializedRef.current = false;
  }, [cleanupParticipant, clearStoredSession, unsubscribeFromChanges]);

  // Heartbeat to keep connection alive and detect stale participants
  const startHeartbeat = useCallback(() => {
    if (heartbeatIntervalRef.current) {
      clearInterval(heartbeatIntervalRef.current);
    }

    console.log("💓 [Heartbeat] Starting heartbeat interval");

    heartbeatIntervalRef.current = setInterval(async () => {
      if (myParticipantIdRef.current) {
        const { error } = await supabase
          .from("meeting_participants")
          .update({ last_seen_at: new Date().toISOString() })
          .eq("id", myParticipantIdRef.current);
        
        if (error) {
          console.error("❌ [Heartbeat] Failed:", error);
        }
      }
    }, HEARTBEAT_INTERVAL);
  }, []);

  // Start stale participant check (hosts only)
  const startStaleCheck = useCallback(() => {
    if (staleCheckIntervalRef.current) {
      clearInterval(staleCheckIntervalRef.current);
    }

    console.log("🔍 [Stale Check] Starting stale check interval");

    staleCheckIntervalRef.current = setInterval(() => {
      checkStaleParticipants();
    }, HEARTBEAT_INTERVAL * 2); // Check every 20 seconds
  }, [checkStaleParticipants]);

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
        startStaleCheck();
      }
    };

    init();

    return () => {
      console.log("🧹 Cleaning up meeting state (unmount)");
      
      // Stop intervals
      if (heartbeatIntervalRef.current) {
        clearInterval(heartbeatIntervalRef.current);
        heartbeatIntervalRef.current = null;
      }
      if (staleCheckIntervalRef.current) {
        clearInterval(staleCheckIntervalRef.current);
        staleCheckIntervalRef.current = null;
      }
      
      // Unsubscribe from realtime
      unsubscribeFromChanges();
      
      // Reset initialization flag
      isInitializedRef.current = false;
    };
  }, [roomId, userId, peerId, initializeMeeting, fetchParticipants, subscribeToChanges, startHeartbeat, startStaleCheck, unsubscribeFromChanges]);

  // Handle page unload - CRITICAL: Mark as disconnected
  useEffect(() => {
    const handleBeforeUnload = () => {
      console.log("🚪 [BeforeUnload] Page unloading, marking as disconnected");
      
      if (myParticipantIdRef.current) {
        // Use sendBeacon-style fetch for reliable delivery on page close
        const url = `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/meeting_participants?id=eq.${myParticipantIdRef.current}`;
        const headers = {
          "Content-Type": "application/json",
          "apikey": import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          "Authorization": `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          "Prefer": "return=minimal",
        };
        const body = JSON.stringify({ is_connected: false, last_seen_at: new Date().toISOString() });
        
        fetch(url, {
          method: "PATCH",
          headers,
          body,
          keepalive: true,
        }).catch(() => {});
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        // User switched tabs or minimized - still connected but update last_seen
        if (myParticipantIdRef.current) {
          supabase
            .from("meeting_participants")
            .update({ last_seen_at: new Date().toISOString() })
            .eq("id", myParticipantIdRef.current)
            .then(() => {});
        }
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  // CRITICAL FIX: Compute effective role using both localParticipant AND isHost prop
  // This handles the race condition where localParticipant may not be set yet
  const effectiveRole = localParticipant?.role || (isHost ? "host" : "participant");
  const effectiveIsHost = effectiveRole === "host";
  const effectiveIsCohost = effectiveRole === "cohost";
  const effectiveCanManage = effectiveIsHost || effectiveIsCohost;

  return {
    // State
    meetingRoom,
    participants,
    localParticipant,
    isLoading,
    error,
    isBanned,
    isSubscribed,
    isHost: effectiveIsHost,
    isCohost: effectiveIsCohost,
    canManageParticipants: effectiveCanManage,

    // Actions
    updateLocalState,
    changeParticipantRole,
    banParticipantInDb,
    endMeeting,
    leaveMeeting,
    fetchParticipants,
    resubscribe: subscribeToChanges,
    unsubscribe: unsubscribeFromChanges,
    cleanupParticipant,
  };
};

export default useMeetingState;
