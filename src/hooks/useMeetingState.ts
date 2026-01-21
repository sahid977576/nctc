import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { RealtimeChannel } from "@supabase/supabase-js";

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
  is_banned?: boolean;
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
  
  const channelRef = useRef<RealtimeChannel | null>(null);
  const heartbeatIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const myParticipantIdRef = useRef<string | null>(null);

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
        timestamp: Date.now(),
      }));
    } catch (e) {
      console.error("Error storing session:", e);
    }
  }, [roomId, peerId]);

  // Clear stored session
  const clearStoredSession = useCallback(() => {
    try {
      localStorage.removeItem(`${STORAGE_KEY_PREFIX}${roomId}`);
    } catch (e) {
      console.error("Error clearing session:", e);
    }
  }, [roomId]);

  // Create or join meeting room
  const initializeMeeting = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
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
        room = existingRoom as MeetingRoom;
      } else if (isHost) {
        // Create new room if host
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
      
      if (storedSession) {
        // Try to restore existing participant record
        const { data: existingParticipant } = await supabase
          .from("meeting_participants")
          .select("*")
          .eq("room_id", roomId)
          .eq("user_id", userId)
          .maybeSingle();

        if (existingParticipant) {
          // Update existing record with new peer_id and mark as connected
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
            setIsLoading(false);
            return room;
          }
        }
      }

      // Create new participant record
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
        // If duplicate, try to update existing
        if (participantError.code === "23505") {
          const { data: existingParticipant } = await supabase
            .from("meeting_participants")
            .select("*")
            .eq("room_id", roomId)
            .eq("user_id", userId)
            .single();

          if (existingParticipant) {
            const { data: updated } = await supabase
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

            if (updated) {
              myParticipantIdRef.current = updated.id;
              setLocalParticipant(updated as MeetingParticipant);
              storeSession(updated.id, updated.role as MeetingRole);
            }
          }
        } else {
          throw participantError;
        }
      } else {
        myParticipantIdRef.current = newParticipant.id;
        setLocalParticipant(newParticipant as MeetingParticipant);
        storeSession(newParticipant.id, participantRole);
      }

      setIsLoading(false);
      return room;
    } catch (err: any) {
      console.error("Error initializing meeting:", err);
      setError(err.message || "Failed to join meeting");
      setIsLoading(false);
      return null;
    }
  }, [roomId, userId, displayName, isHost, peerId, getStoredSession, storeSession]);

  // Fetch all participants
  const fetchParticipants = useCallback(async () => {
    const { data, error } = await supabase
      .from("meeting_participants")
      .select("*")
      .eq("room_id", roomId)
      .eq("is_connected", true);

    if (!error && data) {
      setParticipants(data as MeetingParticipant[]);
    }
  }, [roomId]);

  // Update local participant state in database
  const updateLocalState = useCallback(async (updates: Partial<MeetingParticipant>) => {
    if (!myParticipantIdRef.current) return;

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

    console.log("📊 [DB] Changing role for participant:", participantId, "to:", newRole);
    
    const { error, data } = await supabase
      .from("meeting_participants")
      .update({ role: newRole })
      .eq("id", participantId)
      .select()
      .single();

    if (!error && data) {
      console.log("✅ [DB] Role updated successfully:", data);
    } else {
      console.error("❌ [DB] Role update failed:", error);
    }

    return !error;
  }, [localParticipant]);

  // Ban a participant (host/cohost only) - marks them as banned in DB
  const banParticipantInDb = useCallback(async (participantId: string) => {
    if (!localParticipant) return false;
    if (localParticipant.role !== "host" && localParticipant.role !== "cohost") {
      console.warn("Only host/cohost can ban participants");
      return false;
    }

    console.log("🚫 [DB] Banning participant:", participantId);
    
    // Mark participant as disconnected and banned
    const { error } = await supabase
      .from("meeting_participants")
      .update({ 
        is_connected: false,
      })
      .eq("id", participantId);

    if (!error) {
      // Also delete the participant record to force them out
      await supabase
        .from("meeting_participants")
        .delete()
        .eq("id", participantId);
      
      console.log("✅ [DB] Participant banned and removed");
    }

    return !error;
  }, [localParticipant]);

  // End meeting (host only)
  const endMeeting = useCallback(async () => {
    if (!localParticipant || localParticipant.role !== "host") return false;

    // Mark room as inactive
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

  // Subscribe to realtime changes
  const subscribeToChanges = useCallback(() => {
    if (channelRef.current) {
      channelRef.current.unsubscribe();
    }

    const channel = supabase
      .channel(`meeting:${roomId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "meeting_participants",
          filter: `room_id=eq.${roomId}`,
        },
        (payload) => {
          console.log("🔄 Participant change:", payload.eventType, payload);

          if (payload.eventType === "INSERT") {
            const newParticipant = payload.new as MeetingParticipant;
            setParticipants((prev) => {
              if (prev.some((p) => p.id === newParticipant.id)) return prev;
              return [...prev, newParticipant];
            });
            if (newParticipant.user_id !== userId) {
              onParticipantJoined?.(newParticipant);
            }
          } else if (payload.eventType === "UPDATE") {
            const updatedParticipant = payload.new as MeetingParticipant;
            const oldParticipant = payload.old as MeetingParticipant;

            // Check for role change
            if (oldParticipant.role !== updatedParticipant.role) {
              const isLocalUser = updatedParticipant.user_id === userId;
              console.log("👑 [Realtime] Role changed:", oldParticipant.role, "->", updatedParticipant.role, "isLocal:", isLocalUser);
              onRoleChanged?.(updatedParticipant.id, updatedParticipant.role, isLocalUser);
            }

            // Update local participant if it's us
            if (updatedParticipant.user_id === userId) {
              console.log("📊 [Realtime] Updating local participant:", updatedParticipant);
              setLocalParticipant(updatedParticipant);
              storeSession(updatedParticipant.id, updatedParticipant.role);
              
              // If we're marked as disconnected by someone else (banned), trigger ban
              if (!updatedParticipant.is_connected && oldParticipant.is_connected) {
                console.log("🚫 [Realtime] We were disconnected - likely banned");
                setIsBanned(true);
                clearStoredSession();
                onBanned?.();
              }
            }

            setParticipants((prev) => {
              // If disconnected, remove from list
              if (!updatedParticipant.is_connected) {
                if (updatedParticipant.user_id !== userId) {
                  onParticipantLeft?.(updatedParticipant.id);
                }
                return prev.filter((p) => p.id !== updatedParticipant.id);
              }
              // Update in list
              return prev.map((p) =>
                p.id === updatedParticipant.id ? updatedParticipant : p
              );
            });
          } else if (payload.eventType === "DELETE") {
            const deletedParticipant = payload.old as MeetingParticipant;
            
            // If WE were deleted, we've been banned
            if (deletedParticipant.user_id === userId) {
              console.log("🚫 [Realtime] Our participant record was deleted - we were banned");
              setIsBanned(true);
              clearStoredSession();
              onBanned?.();
              return;
            }
            
            setParticipants((prev) =>
              prev.filter((p) => p.id !== deletedParticipant.id)
            );
            onParticipantLeft?.(deletedParticipant.id);
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "meeting_rooms",
          filter: `id=eq.${roomId}`,
        },
        (payload) => {
          console.log("🔄 Room change:", payload);
          const updatedRoom = payload.new as MeetingRoom;
          setMeetingRoom(updatedRoom);

          // Meeting ended
          if (!updatedRoom.is_active) {
            clearStoredSession();
            onMeetingEnded?.();
          }
        }
      )
      .subscribe();

    channelRef.current = channel;
  }, [roomId, userId, onParticipantJoined, onParticipantLeft, onRoleChanged, onMeetingEnded, onBanned, storeSession, clearStoredSession]);

  // Initialize on mount
  useEffect(() => {
    if (!roomId || !userId || !peerId) return;

    const init = async () => {
      const room = await initializeMeeting();
      if (room) {
        await fetchParticipants();
        subscribeToChanges();
        startHeartbeat();
      }
    };

    init();

    return () => {
      if (channelRef.current) {
        channelRef.current.unsubscribe();
      }
      if (heartbeatIntervalRef.current) {
        clearInterval(heartbeatIntervalRef.current);
      }
    };
  }, [roomId, userId, peerId]);

  // Handle page unload
  useEffect(() => {
    const handleBeforeUnload = () => {
      // Don't clear session on refresh - we want to restore
      // Just update last_seen_at
      if (myParticipantIdRef.current) {
        navigator.sendBeacon(
          `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/meeting_participants?id=eq.${myParticipantIdRef.current}`,
          JSON.stringify({ last_seen_at: new Date().toISOString() })
        );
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
