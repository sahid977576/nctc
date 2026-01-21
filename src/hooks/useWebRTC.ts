import { useState, useRef, useCallback, useEffect } from "react";
import Peer, { MediaConnection, DataConnection } from "peerjs";
import { supabase } from "@/integrations/supabase/client";

export type ConnectionQuality = "good" | "medium" | "poor" | "disconnected";
export type ParticipantRole = "host" | "cohost" | "participant";

export interface Participant {
  peerId: string;
  displayName: string;
  stream: MediaStream | null;
  audioEnabled: boolean;
  videoEnabled: boolean;
  isScreenShare?: boolean;
  connectionQuality?: ConnectionQuality;
  role?: ParticipantRole;
}

export interface ChatMessage {
  id: string;
  sender: string;
  senderName: string;
  content: string;
  timestamp: Date;
  type: "text" | "system";
}

export interface WhiteboardAction {
  type: "pencil" | "eraser" | "line" | "rectangle" | "circle";
  points: { x: number; y: number }[];
  color: string;
  size: number;
  sender?: string;
}

export interface AnnotationAction {
  type: "pencil" | "eraser" | "line" | "rectangle" | "circle" | "arrow";
  points: { x: number; y: number }[];
  color: string;
  size: number;
  sender?: string;
}

export interface PinnedState {
  peerId: string | null;
  pinnedBy: string;
}

export interface RoleChangeEvent {
  peerId: string;
  newRole: ParticipantRole;
  changedBy: string;
}

export interface BanEvent {
  peerId: string;
  bannedBy: string;
  reason?: string;
}

export interface WaitingParticipant {
  peerId: string;
  displayName: string;
  requestedAt: Date;
}

export interface WaitingRoomAction {
  type: "admit" | "deny";
  peerId: string;
  actionBy: string;
}

export interface BreakoutRoom {
  id: string;
  name: string;
  participants: string[];
}

export interface BreakoutConfig {
  rooms: BreakoutRoom[];
  isActive: boolean;
}

export interface BreakoutAction {
  type: "start" | "end" | "assign" | "broadcast";
  rooms?: BreakoutRoom[];
  peerId?: string;
  roomId?: string;
  message?: string;
  actionBy: string;
}

interface RoomPresence {
  peerId: string;
  displayName: string;
  isHost: boolean;
  isWaiting?: boolean;
  joinedAt: number;
}

interface UseWebRTCProps {
  roomId: string;
  displayName: string;
  isHost: boolean;
  enableWaitingRoom?: boolean;
  onParticipantJoined?: (participant: Participant) => void;
  onParticipantLeft?: (peerId: string) => void;
}

export const useWebRTC = ({
  roomId,
  displayName,
  isHost,
  enableWaitingRoom = false,
  onParticipantJoined,
  onParticipantLeft,
}: UseWebRTCProps) => {
  const [peer, setPeer] = useState<Peer | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [participants, setParticipants] = useState<Map<string, Participant>>(new Map());
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [whiteboardActions, setWhiteboardActions] = useState<WhiteboardAction[]>([]);
  const [annotationActions, setAnnotationActions] = useState<AnnotationAction[]>([]);
  const [pinnedState, setPinnedState] = useState<PinnedState | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [localRole, setLocalRole] = useState<ParticipantRole>(isHost ? "host" : "participant");
  const [isBanned, setIsBanned] = useState(false);
  const [bannedPeers, setBannedPeers] = useState<Set<string>>(new Set());
  const [waitingParticipants, setWaitingParticipants] = useState<WaitingParticipant[]>([]);
  const [isInWaitingRoom, setIsInWaitingRoom] = useState(!isHost && enableWaitingRoom);
  const [isAdmitted, setIsAdmitted] = useState(isHost || !enableWaitingRoom);
  const [waitingRoomDenied, setWaitingRoomDenied] = useState(false);
  
  // Breakout room state
  const [breakoutConfig, setBreakoutConfig] = useState<BreakoutConfig | null>(null);
  const [assignedBreakoutRoom, setAssignedBreakoutRoom] = useState<string | null>(null);
  const [isInBreakoutRoom, setIsInBreakoutRoom] = useState(false);
  const [breakoutBroadcastMessage, setBreakoutBroadcastMessage] = useState<string | null>(null);

  const peerRef = useRef<Peer | null>(null);
  const mediaConnectionsRef = useRef<Map<string, MediaConnection>>(new Map());
  const dataConnectionsRef = useRef<Map<string, DataConnection>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const connectionQualityIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const roomChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const knownPeersRef = useRef<Set<string>>(new Set());
  const connectingPeersRef = useRef<Set<string>>(new Set());
  const myPeerIdRef = useRef<string | null>(null);
  const bannedPeersRef = useRef<Set<string>>(new Set());
  const admittedPeersRef = useRef<Set<string>>(new Set());
  const processedMessagesRef = useRef<Set<string>>(new Set()); // Track processed message IDs to prevent duplicates

  // Calculate connection quality from RTCPeerConnection stats
  const getConnectionQuality = useCallback(async (connection: MediaConnection): Promise<ConnectionQuality> => {
    try {
      const pc = connection.peerConnection;
      if (!pc) return "good";

      const stats = await pc.getStats();
      let packetsLost = 0;
      let packetsReceived = 0;
      let rtt = 0;

      stats.forEach((report) => {
        if (report.type === "inbound-rtp" && report.kind === "video") {
          packetsLost += report.packetsLost || 0;
          packetsReceived += report.packetsReceived || 0;
        }
        if (report.type === "candidate-pair" && report.state === "succeeded") {
          rtt = report.currentRoundTripTime || 0;
        }
      });

      const lossRate = packetsReceived > 0 ? packetsLost / (packetsLost + packetsReceived) : 0;

      if (lossRate > 0.1 || rtt > 0.5) return "poor";
      if (lossRate > 0.05 || rtt > 0.3) return "medium";
      return "good";
    } catch (err) {
      console.error("Error getting connection quality:", err);
      return "good";
    }
  }, []);

  // Update connection quality for all participants
  const updateConnectionQuality = useCallback(async () => {
    const updates: { peerId: string; quality: ConnectionQuality }[] = [];

    for (const [peerId, connection] of mediaConnectionsRef.current) {
      const quality = await getConnectionQuality(connection);
      updates.push({ peerId, quality });
    }

    if (updates.length > 0) {
      setParticipants((prev) => {
        const updated = new Map(prev);
        updates.forEach(({ peerId, quality }) => {
          const participant = updated.get(peerId);
          if (participant) {
            updated.set(peerId, { ...participant, connectionQuality: quality });
          }
        });
        return updated;
      });
    }
  }, [getConnectionQuality]);

  // Initialize local media stream
  const initializeMedia = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: {
          width: { ideal: 1280, max: 1920 },
          height: { ideal: 720, max: 1080 },
          frameRate: { ideal: 30, max: 30 },
        },
      });
      
      localStreamRef.current = stream;
      setLocalStream(stream);
      console.log("✅ Media initialized with tracks:", stream.getTracks().map(t => `${t.kind}:${t.enabled}`));
      return stream;
    } catch (err: any) {
      console.error("Failed to get media:", err);
      
      // Try audio only
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        localStreamRef.current = audioStream;
        setLocalStream(audioStream);
        setVideoEnabled(false);
        return audioStream;
      } catch {
        setError("Could not access camera or microphone. Please check permissions.");
        throw new Error("Media access denied");
      }
    }
  }, []);

  // Send data to all connected peers
  const broadcast = useCallback((type: string, data: any, originalSender?: string) => {
    const myId = myPeerIdRef.current;
    const sender = originalSender || myId;
    dataConnectionsRef.current.forEach((conn) => {
      if (conn.open) {
        conn.send({ type, data, sender, senderName: displayName, originalSender: sender });
      }
    });
  }, [displayName]);

  // Re-broadcast critical events to ensure all participants receive them
  const rebroadcast = useCallback((type: string, data: any, originalSender: string, receivedFrom: string) => {
    const myId = myPeerIdRef.current;
    dataConnectionsRef.current.forEach((conn) => {
      // Don't send back to the peer we received from, or to the original sender
      if (conn.open && conn.peer !== receivedFrom && conn.peer !== originalSender) {
        conn.send({ type, data, sender: originalSender, senderName: displayName, originalSender, isRebroadcast: true });
      }
    });
  }, [displayName]);

  // Remove a participant - PROPER CLEANUP
  const removeParticipant = useCallback((peerId: string) => {
    console.log("🚪 [WebRTC] Removing participant:", peerId);
    
    // Close media connection and underlying RTCPeerConnection
    const mediaConn = mediaConnectionsRef.current.get(peerId);
    if (mediaConn) {
      try {
        if (mediaConn.peerConnection) {
          mediaConn.peerConnection.close();
        }
        mediaConn.close();
      } catch (e) {
        console.error("Error closing media connection:", e);
      }
      mediaConnectionsRef.current.delete(peerId);
    }
    
    // Close data connection
    const dataConn = dataConnectionsRef.current.get(peerId);
    if (dataConn) {
      try {
        dataConn.close();
      } catch (e) {
        console.error("Error closing data connection:", e);
      }
      dataConnectionsRef.current.delete(peerId);
    }
    
    // Clear from tracking sets
    knownPeersRef.current.delete(peerId);
    connectingPeersRef.current.delete(peerId);
    
    // Remove from UI immediately
    setParticipants((prev) => {
      const updated = new Map(prev);
      updated.delete(peerId);
      console.log("🚪 [WebRTC] Participants after removal:", updated.size);
      return updated;
    });
    
    onParticipantLeft?.(peerId);
  }, [onParticipantLeft]);

  // Handle data connection messages
  const setupDataConnection = useCallback((conn: DataConnection) => {
    console.log("📡 Setting up data connection with:", conn.peer);
    
    conn.on("open", () => {
      console.log("✅ Data connection OPEN with:", conn.peer);
      dataConnectionsRef.current.set(conn.peer, conn);
      
      // Send our info including current role
      conn.send({
        type: "participant-info",
        data: {
          displayName,
          audioEnabled,
          videoEnabled,
          isHost,
          role: localRole,
        },
        sender: myPeerIdRef.current,
        senderName: displayName,
      });
      
      // Request role sync from existing participants
      conn.send({
        type: "role-sync-request",
        data: {},
        sender: myPeerIdRef.current,
        senderName: displayName,
      });
    });

    conn.on("data", (message: any) => {
      // Generate a unique message ID for deduplication
      const messageId = message.messageId || `${message.type}-${message.originalSender || message.sender}-${JSON.stringify(message.data)}`;
      
      // Check if we've already processed this message
      if (processedMessagesRef.current.has(messageId)) {
        console.log("🔄 Skipping duplicate message:", messageId.substring(0, 50));
        return;
      }
      
      // Mark as processed (limit size to prevent memory leak)
      processedMessagesRef.current.add(messageId);
      if (processedMessagesRef.current.size > 1000) {
        const iterator = processedMessagesRef.current.values();
        for (let i = 0; i < 500; i++) {
          processedMessagesRef.current.delete(iterator.next().value);
        }
      }

      // Helper to re-broadcast critical events
      const shouldRebroadcast = ["role-change", "ban", "waiting-room-action", "pin-state", "mute-all"].includes(message.type);
      
      if (shouldRebroadcast && !message.isRebroadcast) {
        // Re-broadcast to other peers (not back to sender)
        const originalSender = message.originalSender || message.sender;
        dataConnectionsRef.current.forEach((otherConn) => {
          if (otherConn.open && otherConn.peer !== conn.peer && otherConn.peer !== originalSender) {
            otherConn.send({ 
              ...message, 
              isRebroadcast: true, 
              messageId,
              originalSender 
            });
          }
        });
      }

      if (message.type === "chat") {
        setChatMessages((prev) => [
          ...prev,
          {
            id: Date.now().toString(),
            sender: message.sender,
            senderName: message.senderName,
            content: message.data,
            timestamp: new Date(),
            type: "text",
          },
        ]);
      } else if (message.type === "participant-info") {
        setParticipants((prev) => {
          const updated = new Map(prev);
          const existing = updated.get(conn.peer);
          if (existing) {
            updated.set(conn.peer, {
              ...existing,
              displayName: message.data.displayName,
              audioEnabled: message.data.audioEnabled,
              videoEnabled: message.data.videoEnabled,
              role: message.data.role,
            });
          } else {
            // Create placeholder if not exists
            updated.set(conn.peer, {
              peerId: conn.peer,
              displayName: message.data.displayName,
              stream: null,
              audioEnabled: message.data.audioEnabled,
              videoEnabled: message.data.videoEnabled,
              role: message.data.role,
              connectionQuality: "good",
            });
          }
          return updated;
        });
      } else if (message.type === "media-state") {
        setParticipants((prev) => {
          const updated = new Map(prev);
          const existing = updated.get(conn.peer);
          if (existing) {
            updated.set(conn.peer, {
              ...existing,
              audioEnabled: message.data.audioEnabled,
              videoEnabled: message.data.videoEnabled,
            });
          }
          return updated;
        });
      } else if (message.type === "hand-raised") {
        setChatMessages((prev) => [
          ...prev,
          {
            id: Date.now().toString(),
            sender: message.sender,
            senderName: message.senderName,
            content: `${message.senderName} ${message.data ? "raised" : "lowered"} their hand`,
            timestamp: new Date(),
            type: "system",
          },
        ]);
      } else if (message.type === "mute-all" && !isHost) {
        if (localStreamRef.current) {
          localStreamRef.current.getAudioTracks().forEach((track) => {
            track.enabled = false;
          });
          setAudioEnabled(false);
        }
      } else if (message.type === "whiteboard") {
        const action: WhiteboardAction = { ...message.data, sender: message.sender };
        setWhiteboardActions((prev) => [...prev, action]);
      } else if (message.type === "annotation") {
        const action: AnnotationAction = { ...message.data, sender: message.sender };
        setAnnotationActions((prev) => [...prev, action]);
      } else if (message.type === "screen-share-started") {
        // Notify that screen share has started with audio
        console.log("📺 Screen share started by:", message.sender);
      } else if (message.type === "pin-state") {
        // Host pinned/unpinned something - sync to all participants
        const pinData = message.data as PinnedState;
        console.log("📌 Pin state received:", pinData);
        setPinnedState(pinData);
      } else if (message.type === "role-change") {
        // Role change from host/cohost
        const roleData = message.data as RoleChangeEvent;
        console.log("👑 Role change received:", roleData, "from:", message.originalSender || message.sender);
        
        // If this is for us, update local role
        if (roleData.peerId === myPeerIdRef.current) {
          setLocalRole(roleData.newRole);
          setChatMessages((prev) => [
            ...prev,
            {
              id: Date.now().toString(),
              sender: "system",
              senderName: "System",
              content: `You have been ${roleData.newRole === "host" ? "promoted to Host" : roleData.newRole === "cohost" ? "promoted to Co-Host" : "changed to Participant"}`,
              timestamp: new Date(),
              type: "system",
            },
          ]);
        }
        
        // Update participant role in state
        setParticipants((prev) => {
          const updated = new Map(prev);
          const participant = updated.get(roleData.peerId);
          if (participant) {
            updated.set(roleData.peerId, { ...participant, role: roleData.newRole });
          }
          return updated;
        });
      } else if (message.type === "ban") {
        // Someone got banned
        const banData = message.data as BanEvent;
        console.log("🚫 Ban received:", banData, "from:", message.originalSender || message.sender);
        
        // If this is for us, we've been banned
        if (banData.peerId === myPeerIdRef.current) {
          setIsBanned(true);
          setChatMessages((prev) => [
            ...prev,
            {
              id: Date.now().toString(),
              sender: "system",
              senderName: "System",
              content: `You have been removed from the meeting${banData.reason ? `: ${banData.reason}` : ""}`,
              timestamp: new Date(),
              type: "system",
            },
          ]);
        } else {
          // Add to banned list and remove participant
          bannedPeersRef.current.add(banData.peerId);
          setBannedPeers(new Set(bannedPeersRef.current));
          
          // Remove the banned participant
          setParticipants((prev) => {
            const updated = new Map(prev);
            updated.delete(banData.peerId);
            return updated;
          });
          
          setChatMessages((prev) => [
            ...prev,
            {
              id: Date.now().toString(),
              sender: "system",
              senderName: "System",
              content: `A participant was removed from the meeting`,
              timestamp: new Date(),
              type: "system",
            },
          ]);
        }
      } else if (message.type === "waiting-room-request") {
        // Someone is requesting to join (host receives this)
        if (isHost || localRole === "host" || localRole === "cohost") {
          const waitingData = message.data as { peerId: string; displayName: string };
          console.log("🚪 Waiting room request from:", waitingData);
          setWaitingParticipants((prev) => {
            // Don't add duplicates
            if (prev.some(p => p.peerId === waitingData.peerId)) return prev;
            return [...prev, {
              peerId: waitingData.peerId,
              displayName: waitingData.displayName,
              requestedAt: new Date(),
            }];
          });
        }
      } else if (message.type === "waiting-room-action") {
        // Host admitted or denied someone
        const action = message.data as WaitingRoomAction;
        console.log("🚪 Waiting room action:", action);
        
        // If this action is for us
        if (action.peerId === myPeerIdRef.current) {
          if (action.type === "admit") {
            setIsInWaitingRoom(false);
            setIsAdmitted(true);
            setChatMessages((prev) => [
              ...prev,
              {
                id: Date.now().toString(),
                sender: "system",
                senderName: "System",
                content: "You have been admitted to the meeting",
                timestamp: new Date(),
                type: "system",
              },
            ]);
          } else if (action.type === "deny") {
            setWaitingRoomDenied(true);
            setIsInWaitingRoom(false);
          }
        }
        
        // Remove from waiting list (for hosts)
        setWaitingParticipants((prev) => prev.filter(p => p.peerId !== action.peerId));
        
        // If admitted, add to admitted peers
        if (action.type === "admit") {
          admittedPeersRef.current.add(action.peerId);
        }
      } else if (message.type === "role-sync-request") {
        // New participant asking for current roles - respond with our known roles
        // Use setParticipants to access current state without stale closures
        setParticipants((currentParticipants) => {
          const rolesData: { peerId: string; role: ParticipantRole }[] = [];
          currentParticipants.forEach((p, peerId) => {
            if (p.role) {
              rolesData.push({ peerId, role: p.role });
            }
          });
          // Include local role
          if (myPeerIdRef.current) {
            rolesData.push({ peerId: myPeerIdRef.current, role: localRole });
          }
          if (rolesData.length > 0 && conn.open) {
            conn.send({
              type: "role-sync-response",
              data: rolesData,
              sender: myPeerIdRef.current,
              senderName: displayName,
            });
          }
          // Return unchanged state
          return currentParticipants;
        });
      } else if (message.type === "role-sync-response") {
        // Received role sync data from another participant
        const rolesData = message.data as { peerId: string; role: ParticipantRole }[];
        console.log("🔄 Role sync received:", rolesData);
        setParticipants((prev) => {
          const updated = new Map(prev);
          rolesData.forEach(({ peerId, role }) => {
            if (peerId === myPeerIdRef.current) {
              // Don't override our own role from others
              return;
            }
            const participant = updated.get(peerId);
            if (participant) {
              updated.set(peerId, { ...participant, role });
            }
          });
          return updated;
        });
      } else if (message.type === "breakout-action") {
        // Breakout room actions from host
        const action = message.data as BreakoutAction;
        console.log("🏠 Breakout action received:", action);
        
        if (action.type === "start" && action.rooms) {
          // Host started breakout rooms
          setBreakoutConfig({ rooms: action.rooms, isActive: true });
          
          // Check if we're assigned to a room
          const myRoom = action.rooms.find(r => r.participants.includes(myPeerIdRef.current || ""));
          if (myRoom) {
            setAssignedBreakoutRoom(myRoom.name);
            setChatMessages((prev) => [
              ...prev,
              {
                id: Date.now().toString(),
                sender: "system",
                senderName: "System",
                content: `You have been assigned to ${myRoom.name}. Click 'Join Room' to enter.`,
                timestamp: new Date(),
                type: "system",
              },
            ]);
          }
        } else if (action.type === "end") {
          // Host ended breakout rooms - bring everyone back
          setBreakoutConfig(null);
          setAssignedBreakoutRoom(null);
          setIsInBreakoutRoom(false);
          setChatMessages((prev) => [
            ...prev,
            {
              id: Date.now().toString(),
              sender: "system",
              senderName: "System",
              content: "Breakout rooms have been closed. You are back in the main room.",
              timestamp: new Date(),
              type: "system",
            },
          ]);
        } else if (action.type === "broadcast" && action.message) {
          // Host broadcast message to all rooms
          setBreakoutBroadcastMessage(action.message);
        } else if (action.type === "assign" && action.peerId === myPeerIdRef.current && action.roomId) {
          // We've been moved to a different room
          const room = breakoutConfig?.rooms.find(r => r.id === action.roomId);
          if (room) {
            setAssignedBreakoutRoom(room.name);
            setChatMessages((prev) => [
              ...prev,
              {
                id: Date.now().toString(),
                sender: "system",
                senderName: "System",
                content: `You have been moved to ${room.name}.`,
                timestamp: new Date(),
                type: "system",
              },
            ]);
          }
        }
      }
    });

    conn.on("close", () => {
      console.log("❌ Data connection closed with:", conn.peer);
      dataConnectionsRef.current.delete(conn.peer);
    });

    conn.on("error", (err) => {
      console.error("Data connection error with:", conn.peer, err);
    });
  }, [displayName, audioEnabled, videoEnabled, isHost, localRole]);

  // Setup media call handlers - CRITICAL for receiving remote streams
  // Each MediaConnection represents a separate RTCPeerConnection to one peer
  const setupMediaCallHandlers = useCallback((call: MediaConnection) => {
    console.log("📹 [Mesh] Setting up media call handlers for:", call.peer);
    
    // Store the connection immediately
    mediaConnectionsRef.current.set(call.peer, call);
    
    // Monitor connection state
    const pc = call.peerConnection;
    if (pc) {
      console.log("📹 [Mesh] RTCPeerConnection state for", call.peer, ":", pc.connectionState, pc.iceConnectionState);
      
      pc.oniceconnectionstatechange = () => {
        console.log("🧊 [Mesh] ICE state change for", call.peer, ":", pc.iceConnectionState);
        
        // Handle reconnection if ICE fails
        if (pc.iceConnectionState === "failed" || pc.iceConnectionState === "disconnected") {
          console.warn("⚠️ [Mesh] ICE connection issue with", call.peer, "- may need reconnection");
          
          // Update connection quality
          setParticipants((prev) => {
            const updated = new Map(prev);
            const existing = updated.get(call.peer);
            if (existing) {
              updated.set(call.peer, { 
                ...existing, 
                connectionQuality: pc.iceConnectionState === "failed" ? "disconnected" : "poor" 
              });
            }
            return updated;
          });
        }
      };
      
      pc.onconnectionstatechange = () => {
        console.log("🔗 [Mesh] Connection state change for", call.peer, ":", pc.connectionState);
      };
    }
    
    call.on("stream", (remoteStream) => {
      console.log("✅ [Mesh] RECEIVED STREAM from:", call.peer, 
        "tracks:", remoteStream.getTracks().map(t => `${t.kind}:${t.enabled}:${t.readyState}`));
      
      // CRITICAL: Ensure track is live
      const videoTracks = remoteStream.getVideoTracks();
      const audioTracks = remoteStream.getAudioTracks();
      
      if (videoTracks.length > 0) {
        console.log("🎥 [Mesh] Video track from", call.peer, ":", videoTracks[0].label, "enabled:", videoTracks[0].enabled);
      }
      if (audioTracks.length > 0) {
        console.log("🔊 [Mesh] Audio track from", call.peer, ":", audioTracks[0].label, "enabled:", audioTracks[0].enabled);
      }
      
      setParticipants((prev) => {
        const updated = new Map(prev);
        const existing = updated.get(call.peer);
        const participant: Participant = {
          peerId: call.peer,
          displayName: existing?.displayName || (call.peer.includes("-host") ? "Teacher" : "Student"),
          stream: remoteStream,
          audioEnabled: audioTracks.some(t => t.enabled),
          videoEnabled: videoTracks.some(t => t.enabled),
          connectionQuality: "good",
          role: existing?.role,
        };
        updated.set(call.peer, participant);
        console.log("📊 [Mesh] Participants updated with stream, count:", updated.size);
        return updated;
      });
      
      onParticipantJoined?.({
        peerId: call.peer,
        displayName: call.peer.includes("-host") ? "Teacher" : "Student",
        stream: remoteStream,
        audioEnabled: true,
        videoEnabled: true,
      });
    });

    call.on("close", () => {
      console.log("📹 [Mesh] Media call closed with:", call.peer);
      removeParticipant(call.peer);
    });

    call.on("error", (err) => {
      console.error("📹 [Mesh] Media call error with:", call.peer, err);
      // Don't remove participant on error - may be recoverable
    });
  }, [onParticipantJoined, removeParticipant]);

  // Connect to a specific peer (full mesh - bidirectional)
  // CRITICAL: This function MUST create a new RTCPeerConnection for EACH remote peer
  const connectToPeer = useCallback((remotePeerId: string, forceCall: boolean = false) => {
    const currentPeer = peerRef.current;
    const myId = myPeerIdRef.current;
    
    if (!currentPeer || !myId) {
      console.warn("⚠️ [Mesh] Cannot connect: peer not initialized");
      return;
    }
    
    if (remotePeerId === myId) {
      console.log("⚠️ [Mesh] Skipping self-connection");
      return;
    }
    
    if (!localStreamRef.current) {
      console.warn("⚠️ [Mesh] Cannot connect: no local stream");
      return;
    }
    
    // Check if already connected (have active stream)
    const existingConn = mediaConnectionsRef.current.get(remotePeerId);
    if (existingConn) {
      // Check if connection is actually working
      const pc = existingConn.peerConnection;
      if (pc && (pc.connectionState === "connected" || pc.iceConnectionState === "connected")) {
        console.log("⚠️ [Mesh] Already connected to:", remotePeerId);
        return;
      }
      // Connection exists but may be broken - remove and retry
      console.log("🔄 [Mesh] Existing connection may be broken, cleaning up:", remotePeerId);
      existingConn.close();
      mediaConnectionsRef.current.delete(remotePeerId);
    }
    
    if (connectingPeersRef.current.has(remotePeerId)) {
      console.log("⚠️ [Mesh] Already connecting to:", remotePeerId);
      return;
    }
    
    // FULL MESH: Both sides should attempt connection
    // Lower peer ID initiates first, but higher ID will call if no incoming call received
    // forceCall=true bypasses the deterministic check (used when receiving presence but no call)
    if (!forceCall && myId > remotePeerId) {
      console.log("🔄 [Mesh] Waiting for", remotePeerId, "to call us (deterministic order)");
      
      // Set a timeout - if we don't receive a call, initiate one ourselves
      setTimeout(() => {
        if (!mediaConnectionsRef.current.has(remotePeerId) && knownPeersRef.current.has(remotePeerId)) {
          console.log("⏰ [Mesh] Timeout waiting for call from", remotePeerId, "- initiating connection");
          connectToPeer(remotePeerId, true); // Force call
        }
      }, 3000);
      return;
    }
    
    console.log("📞 [Mesh] CALLING peer:", remotePeerId, "(forceCall:", forceCall, ")");
    connectingPeersRef.current.add(remotePeerId);
    
    // Establish data connection first
    if (!dataConnectionsRef.current.has(remotePeerId)) {
      try {
        const dataConn = currentPeer.connect(remotePeerId, { reliable: true });
        setupDataConnection(dataConn);
      } catch (err) {
        console.error("❌ [Mesh] Failed to create data connection:", err);
      }
    }
    
    // Establish media connection - THIS CREATES A NEW RTCPeerConnection
    try {
      const mediaConn = currentPeer.call(remotePeerId, localStreamRef.current);
      if (!mediaConn) {
        console.error("❌ [Mesh] Failed to create media call to:", remotePeerId);
        connectingPeersRef.current.delete(remotePeerId);
        return;
      }
      
      console.log("✅ [Mesh] Media call created to:", remotePeerId);
      setupMediaCallHandlers(mediaConn);
    } catch (err) {
      console.error("❌ [Mesh] Error calling peer:", remotePeerId, err);
    } finally {
      connectingPeersRef.current.delete(remotePeerId);
    }
  }, [setupDataConnection, setupMediaCallHandlers]);

  // Handle incoming call - CRITICAL for mesh to work
  // When we receive a call, we MUST answer with our local stream
  const handleIncomingCall = useCallback((call: MediaConnection) => {
    console.log("📞 [Mesh] INCOMING CALL from:", call.peer);
    
    // Check if we already have a working connection
    const existingConn = mediaConnectionsRef.current.get(call.peer);
    if (existingConn) {
      const pc = existingConn.peerConnection;
      if (pc && (pc.connectionState === "connected" || pc.iceConnectionState === "connected")) {
        console.log("⚠️ [Mesh] Already have working connection to:", call.peer, "- ignoring duplicate call");
        return;
      }
      // Existing connection is broken, clean it up
      console.log("🔄 [Mesh] Replacing broken connection to:", call.peer);
      existingConn.close();
      mediaConnectionsRef.current.delete(call.peer);
    }
    
    if (!localStreamRef.current) {
      console.error("❌ [Mesh] No local stream to answer with! Waiting for media...");
      // Retry after a short delay
      setTimeout(() => {
        if (localStreamRef.current) {
          console.log("🔄 [Mesh] Retrying answer to:", call.peer);
          handleIncomingCall(call);
        }
      }, 1000);
      return;
    }
    
    console.log("✅ [Mesh] ANSWERING call from:", call.peer, "with stream tracks:", 
      localStreamRef.current.getTracks().map(t => `${t.kind}:${t.enabled}`));
    
    // CRITICAL: Answer with our local stream - this sends our media to the caller
    call.answer(localStreamRef.current);
    setupMediaCallHandlers(call);
    
    // Mark this peer as known
    knownPeersRef.current.add(call.peer);
    
    // Also establish data connection if we don't have one
    const currentPeer = peerRef.current;
    if (currentPeer && !dataConnectionsRef.current.has(call.peer)) {
      try {
        const dataConn = currentPeer.connect(call.peer, { reliable: true });
        setupDataConnection(dataConn);
      } catch (err) {
        console.error("❌ [Mesh] Failed to create reciprocal data connection:", err);
      }
    }
  }, [setupMediaCallHandlers, setupDataConnection]);

  // Setup room presence channel using Supabase Realtime
  const setupRoomPresence = useCallback((peerId: string) => {
    console.log("🔌 Setting up room presence for room:", roomId);
    
    const channel = supabase.channel(`room:${roomId}`, {
      config: {
        presence: {
          key: peerId,
        },
      },
    });

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState<RoomPresence>();
        console.log("👥 Presence sync, state:", Object.keys(state));
        
        // Get all other peers in the room
        Object.entries(state).forEach(([key, presences]) => {
          if (presences && presences.length > 0) {
            const presence = presences[0] as unknown as RoomPresence;
            if (presence.peerId && presence.peerId !== peerId && !knownPeersRef.current.has(presence.peerId)) {
              console.log("🆕 Discovered peer:", presence.peerId, "isWaiting:", presence.isWaiting);
              
              // If waiting room is enabled and this peer is waiting, add to waiting list (host only)
              if (enableWaitingRoom && presence.isWaiting && (isHost || localRole === "host" || localRole === "cohost")) {
                setWaitingParticipants((prev) => {
                  if (prev.some(p => p.peerId === presence.peerId)) return prev;
                  return [...prev, {
                    peerId: presence.peerId,
                    displayName: presence.displayName,
                    requestedAt: new Date(),
                  }];
                });
                return; // Don't connect to waiting peers
              }
              
              // Only connect if admitted or waiting room not enabled
              if (!enableWaitingRoom || isHost || isAdmitted || admittedPeersRef.current.has(presence.peerId)) {
                knownPeersRef.current.add(presence.peerId);
                
                // Connect to discovered peer
                setTimeout(() => {
                  connectToPeer(presence.peerId);
                }, 500);
              }
            }
          }
        });
      })
      .on("presence", { event: "join" }, ({ key, newPresences }) => {
        console.log("➡️ Peer joined:", key, newPresences);
        if (newPresences && newPresences.length > 0) {
          const presence = newPresences[0] as unknown as RoomPresence;
          if (presence.peerId !== peerId && !knownPeersRef.current.has(presence.peerId)) {
            knownPeersRef.current.add(presence.peerId);
            
            setChatMessages((prev) => [
              ...prev,
              {
                id: Date.now().toString(),
                sender: "system",
                senderName: "System",
                content: `${presence.displayName} joined the class`,
                timestamp: new Date(),
                type: "system",
              },
            ]);
            
            // Connect to the new peer
            setTimeout(() => {
              connectToPeer(presence.peerId);
            }, 500);
          }
        }
      })
      .on("presence", { event: "leave" }, ({ key, leftPresences }) => {
        console.log("⬅️ Peer left:", key, leftPresences);
        if (leftPresences && leftPresences.length > 0) {
          const presence = leftPresences[0] as unknown as RoomPresence;
          if (presence.peerId !== peerId) {
            removeParticipant(presence.peerId);
            
            setChatMessages((prev) => [
              ...prev,
              {
                id: Date.now().toString(),
                sender: "system",
                senderName: "System",
                content: `${presence.displayName} left the class`,
                timestamp: new Date(),
                type: "system",
              },
            ]);
          }
        }
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          console.log("✅ Room presence subscribed, tracking...");
          await channel.track({
            peerId,
            displayName,
            isHost,
            joinedAt: Date.now(),
          } as RoomPresence);
        }
      });

    roomChannelRef.current = channel;
    return channel;
  }, [roomId, displayName, isHost, connectToPeer, removeParticipant]);

  // Initialize peer connection and room
  const initialize = useCallback(async () => {
    try {
      setIsConnecting(true);
      setError(null);

      // Get media first
      const stream = await initializeMedia();
      
      // Generate unique peer ID
      const uniqueId = Math.random().toString(36).substring(2, 10);
      const peerId = isHost ? `${roomId}-host-${uniqueId}` : `${roomId}-guest-${uniqueId}`;
      myPeerIdRef.current = peerId;
      
      console.log("🆔 Creating peer with ID:", peerId);
      
      const newPeer = new Peer(peerId, {
        debug: 2,
        config: {
          iceServers: [
            { urls: "stun:stun.l.google.com:19302" },
            { urls: "stun:stun1.l.google.com:19302" },
            { urls: "stun:stun2.l.google.com:19302" },
            { urls: "stun:stun3.l.google.com:19302" },
            { urls: "stun:stun4.l.google.com:19302" },
            { urls: "stun:global.stun.twilio.com:3478" },
          ],
        },
      });

      peerRef.current = newPeer;

      newPeer.on("open", (id) => {
        console.log("✅ Peer OPEN with ID:", id);
        setPeer(newPeer);
        setIsConnected(true);
        setIsConnecting(false);
        
        // Setup room presence after peer is ready
        setupRoomPresence(id);
        
        // Start mesh health check - periodically verify all known peers are connected
        const meshHealthCheck = setInterval(() => {
          if (!peerRef.current || peerRef.current.destroyed) {
            clearInterval(meshHealthCheck);
            return;
          }
          
          const knownPeers = Array.from(knownPeersRef.current);
          const connectedPeers = Array.from(mediaConnectionsRef.current.keys());
          
          console.log("🔍 [Mesh Health] Known peers:", knownPeers.length, "Connected:", connectedPeers.length);
          
          // Find peers that are known but not connected
          knownPeers.forEach(peerId => {
            if (peerId === myPeerIdRef.current) return;
            
            const conn = mediaConnectionsRef.current.get(peerId);
            if (!conn) {
              console.log("⚠️ [Mesh Health] Peer", peerId, "known but not connected - attempting connection");
              connectToPeer(peerId, true);
            } else {
              // Check if connection is still alive
              const pc = conn.peerConnection;
              if (pc && (pc.connectionState === "failed" || pc.iceConnectionState === "failed")) {
                console.log("⚠️ [Mesh Health] Connection to", peerId, "failed - reconnecting");
                conn.close();
                mediaConnectionsRef.current.delete(peerId);
                connectToPeer(peerId, true);
              }
            }
          });
        }, 5000); // Check every 5 seconds
        
        // Store interval ref for cleanup
        if (connectionQualityIntervalRef.current) {
          clearInterval(connectionQualityIntervalRef.current);
        }
        connectionQualityIntervalRef.current = meshHealthCheck;
        
        setChatMessages([{
          id: Date.now().toString(),
          sender: "system",
          senderName: "System",
          content: isHost ? "You started the class. Waiting for participants..." : "You joined the class.",
          timestamp: new Date(),
          type: "system",
        }]);
      });

      newPeer.on("call", (call) => {
        console.log("📞 Incoming call event from:", call.peer);
        handleIncomingCall(call);
      });

      newPeer.on("connection", (conn) => {
        console.log("📡 Incoming data connection from:", conn.peer);
        setupDataConnection(conn);
      });

      newPeer.on("error", (err) => {
        console.error("❌ Peer error:", err.type, err.message);
        
        if (err.type === "unavailable-id") {
          // Retry with different ID
          setError("Connection conflict. Please try again.");
        } else if (err.type === "peer-unavailable") {
          // Don't treat as fatal - peer might join later
          console.warn("Peer unavailable, will retry on presence update");
        } else {
          setError(`Connection error: ${err.message}`);
        }
        
        setIsConnecting(false);
      });

      newPeer.on("disconnected", () => {
        console.log("⚠️ Peer disconnected, attempting reconnect...");
        setIsConnected(false);
        
        if (!newPeer.destroyed) {
          setTimeout(() => {
            try {
              newPeer.reconnect();
            } catch (e) {
              console.error("Reconnect failed:", e);
            }
          }, 2000);
        }
      });

      return newPeer;
    } catch (err: any) {
      console.error("❌ Initialization error:", err);
      setError(err.message || "Failed to initialize");
      setIsConnecting(false);
      throw err;
    }
  }, [roomId, displayName, isHost, initializeMedia, setupRoomPresence, handleIncomingCall, setupDataConnection]);

  // Toggle audio
  const toggleAudio = useCallback(() => {
    if (localStreamRef.current) {
      const newState = !audioEnabled;
      localStreamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = newState;
      });
      setAudioEnabled(newState);
      broadcast("media-state", { audioEnabled: newState, videoEnabled });
    }
  }, [audioEnabled, videoEnabled, broadcast]);

  // Toggle video
  const toggleVideo = useCallback(() => {
    if (localStreamRef.current) {
      const newState = !videoEnabled;
      localStreamRef.current.getVideoTracks().forEach((track) => {
        track.enabled = newState;
      });
      setVideoEnabled(newState);
      broadcast("media-state", { audioEnabled, videoEnabled: newState });
    }
  }, [audioEnabled, videoEnabled, broadcast]);

  // Start screen sharing with audio support
  const startScreenShare = useCallback(async () => {
    try {
      // Request screen share with audio
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          cursor: "always",
          displaySurface: "monitor",
        },
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          sampleRate: 48000,
        },
      } as DisplayMediaStreamOptions);
      
      screenStreamRef.current = stream;
      setScreenStream(stream);
      setIsScreenSharing(true);
      
      const videoTrack = stream.getVideoTracks()[0];
      const audioTrack = stream.getAudioTracks()[0];
      
      console.log("📺 Screen share started - Video track:", !!videoTrack, "Audio track:", !!audioTrack);
      
      // Replace/add tracks in all connections
      mediaConnectionsRef.current.forEach((call) => {
        const pc = call.peerConnection;
        if (!pc) return;
        
        const senders = pc.getSenders();
        
        // Replace video track
        const videoSender = senders.find((s) => s.track?.kind === "video");
        if (videoSender && videoTrack) {
          videoSender.replaceTrack(videoTrack);
        }
        
        // Add screen share audio track if available
        if (audioTrack) {
          // Check if we already have this track added
          const existingAudioSenders = senders.filter((s) => s.track?.kind === "audio");
          if (existingAudioSenders.length < 2) {
            // Add the screen share audio as a new track
            try {
              pc.addTrack(audioTrack, stream);
              console.log("🔊 Added screen share audio track to peer:", call.peer);
            } catch (err) {
              console.warn("Could not add screen audio track:", err);
            }
          }
        }
      });
      
      // Notify peers about screen share with audio
      broadcast("screen-share-started", { hasAudio: !!audioTrack });
      
      videoTrack.onended = () => {
        stopScreenShare();
      };
      
      return stream;
    } catch (err) {
      console.error("Screen share failed:", err);
      throw err;
    }
  }, [broadcast]);

  // Stop screen sharing
  const stopScreenShare = useCallback(() => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => track.stop());
      screenStreamRef.current = null;
      setScreenStream(null);
      setIsScreenSharing(false);
      
      if (localStreamRef.current) {
        const videoTrack = localStreamRef.current.getVideoTracks()[0];
        mediaConnectionsRef.current.forEach((call) => {
          const sender = call.peerConnection?.getSenders().find(
            (s) => s.track?.kind === "video"
          );
          if (sender && videoTrack) {
            sender.replaceTrack(videoTrack);
          }
        });
      }
    }
  }, []);

  // Send chat message
  const sendMessage = useCallback((content: string) => {
    broadcast("chat", content);
    setChatMessages((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        sender: myPeerIdRef.current || "me",
        senderName: displayName,
        content,
        timestamp: new Date(),
        type: "text",
      },
    ]);
  }, [broadcast, displayName]);

  // Toggle hand raised
  const toggleHandRaised = useCallback(() => {
    const newState = !handRaised;
    setHandRaised(newState);
    broadcast("hand-raised", newState);
    
    setChatMessages((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        sender: myPeerIdRef.current || "me",
        senderName: displayName,
        content: `You ${newState ? "raised" : "lowered"} your hand`,
        timestamp: new Date(),
        type: "system",
      },
    ]);
  }, [handRaised, broadcast, displayName]);

  // Mute all participants (host only)
  const muteAllParticipants = useCallback(() => {
    if (!isHost) return;
    broadcast("mute-all", true);
    setChatMessages((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        sender: "system",
        senderName: "System",
        content: "Host muted all participants",
        timestamp: new Date(),
        type: "system",
      },
    ]);
  }, [isHost, broadcast]);

  // End session - CRITICAL: Full cleanup of all resources
  const endSession = useCallback(() => {
    console.log("🛑 [WebRTC] Ending session - FULL CLEANUP...");
    
    // Step 1: Clear all intervals first
    console.log("🛑 [WebRTC] Step 1: Clearing intervals...");
    if (connectionQualityIntervalRef.current) {
      clearInterval(connectionQualityIntervalRef.current);
      connectionQualityIntervalRef.current = null;
    }
    
    // Step 2: Unsubscribe from room presence
    console.log("🛑 [WebRTC] Step 2: Unsubscribing from room presence...");
    if (roomChannelRef.current) {
      try {
        supabase.removeChannel(roomChannelRef.current);
      } catch (e) {
        console.error("Error removing room channel:", e);
      }
      roomChannelRef.current = null;
    }
    
    // Step 3: Stop all media tracks
    console.log("🛑 [WebRTC] Step 3: Stopping all media tracks...");
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        console.log("  Stopping track:", track.kind, track.label);
        track.stop();
      });
      localStreamRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => {
        console.log("  Stopping screen track:", track.kind);
        track.stop();
      });
      screenStreamRef.current = null;
    }
    
    // Step 4: Close ALL peer connections properly
    console.log("🛑 [WebRTC] Step 4: Closing", mediaConnectionsRef.current.size, "media connections...");
    mediaConnectionsRef.current.forEach((call, peerId) => {
      try {
        console.log("  Closing media connection to:", peerId);
        // Close underlying RTCPeerConnection first
        if (call.peerConnection) {
          call.peerConnection.close();
        }
        call.close();
      } catch (e) {
        console.error("Error closing media connection:", peerId, e);
      }
    });
    mediaConnectionsRef.current.clear();
    
    console.log("🛑 [WebRTC] Step 5: Closing", dataConnectionsRef.current.size, "data connections...");
    dataConnectionsRef.current.forEach((conn, peerId) => {
      try {
        console.log("  Closing data connection to:", peerId);
        conn.close();
      } catch (e) {
        console.error("Error closing data connection:", peerId, e);
      }
    });
    dataConnectionsRef.current.clear();
    
    // Step 6: Clear all tracking sets
    console.log("🛑 [WebRTC] Step 6: Clearing tracking sets...");
    knownPeersRef.current.clear();
    connectingPeersRef.current.clear();
    admittedPeersRef.current.clear();
    processedMessagesRef.current.clear();
    
    // Step 7: Destroy peer instance
    console.log("🛑 [WebRTC] Step 7: Destroying peer instance...");
    const currentPeer = peerRef.current;
    if (currentPeer) {
      try {
        if (!currentPeer.destroyed) {
          currentPeer.destroy();
        }
      } catch (e) {
        console.error("Error destroying peer:", e);
      }
    }
    
    // Step 8: Reset all state
    console.log("🛑 [WebRTC] Step 8: Resetting state...");
    peerRef.current = null;
    myPeerIdRef.current = null;
    setLocalStream(null);
    setScreenStream(null);
    setParticipants(new Map());
    setIsConnected(false);
    setIsConnecting(false);
    setPeer(null);
    setChatMessages([]);
    setWhiteboardActions([]);
    setAnnotationActions([]);
    setPinnedState(null);
    setWaitingParticipants([]);
    setBreakoutConfig(null);
    setAssignedBreakoutRoom(null);
    setIsInBreakoutRoom(false);
    setBreakoutBroadcastMessage(null);
    
    console.log("✅ [WebRTC] Session ended - all resources cleaned up");
  }, []);

  // Start connection quality monitoring when connected
  useEffect(() => {
    if (isConnected && participants.size > 0) {
      connectionQualityIntervalRef.current = setInterval(() => {
        updateConnectionQuality();
      }, 5000);

      return () => {
        if (connectionQualityIntervalRef.current) {
          clearInterval(connectionQualityIntervalRef.current);
        }
      };
    }
  }, [isConnected, participants.size, updateConnectionQuality]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (connectionQualityIntervalRef.current) {
        clearInterval(connectionQualityIntervalRef.current);
      }
      endSession();
    };
  }, []);

  // Send whiteboard action to all participants
  const sendWhiteboardAction = useCallback((action: WhiteboardAction) => {
    broadcast("whiteboard", action);
  }, [broadcast]);

  // Send annotation action to all participants
  const sendAnnotationAction = useCallback((action: AnnotationAction) => {
    broadcast("annotation", action);
  }, [broadcast]);

  // Broadcast pin state to all participants (host only)
  const broadcastPinState = useCallback((peerId: string | null) => {
    const pinData: PinnedState = {
      peerId,
      pinnedBy: myPeerIdRef.current || "host",
    };
    setPinnedState(pinData);
    broadcast("pin-state", pinData);
    console.log("📌 Broadcasting pin state:", pinData);
  }, [broadcast]);

  // Change participant role (host/cohost only)
  const changeParticipantRole = useCallback((peerId: string, newRole: ParticipantRole) => {
    if (localRole !== "host" && localRole !== "cohost") {
      console.warn("Only hosts and co-hosts can change roles");
      return;
    }
    
    // Can't demote yourself if you're the original host
    if (peerId === myPeerIdRef.current && isHost && newRole !== "host") {
      console.warn("Original host cannot demote themselves");
      return;
    }
    
    const roleData: RoleChangeEvent = {
      peerId,
      newRole,
      changedBy: myPeerIdRef.current || "host",
    };
    
    broadcast("role-change", roleData);
    
    // Update local state
    setParticipants((prev) => {
      const updated = new Map(prev);
      const participant = updated.get(peerId);
      if (participant) {
        updated.set(peerId, { ...participant, role: newRole });
      }
      return updated;
    });
    
    const roleLabel = newRole === "host" ? "Host" : newRole === "cohost" ? "Co-Host" : "Participant";
    setChatMessages((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        sender: "system",
        senderName: "System",
        content: `You changed a participant's role to ${roleLabel}`,
        timestamp: new Date(),
        type: "system",
      },
    ]);
    
    console.log("👑 Role change broadcast:", roleData);
  }, [localRole, isHost, broadcast]);

  // Ban a participant (host/cohost only)
  const banParticipant = useCallback((peerId: string, reason?: string) => {
    if (localRole !== "host" && localRole !== "cohost") {
      console.warn("Only hosts and co-hosts can ban participants");
      return;
    }
    
    // Can't ban yourself
    if (peerId === myPeerIdRef.current) {
      console.warn("Cannot ban yourself");
      return;
    }
    
    const banData: BanEvent = {
      peerId,
      bannedBy: myPeerIdRef.current || "host",
      reason,
    };
    
    broadcast("ban", banData);
    
    // Add to banned list
    bannedPeersRef.current.add(peerId);
    setBannedPeers(new Set(bannedPeersRef.current));
    
    // Remove from participants and close connections
    mediaConnectionsRef.current.get(peerId)?.close();
    mediaConnectionsRef.current.delete(peerId);
    dataConnectionsRef.current.get(peerId)?.close();
    dataConnectionsRef.current.delete(peerId);
    
    setParticipants((prev) => {
      const updated = new Map(prev);
      updated.delete(peerId);
      return updated;
    });
    
    setChatMessages((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        sender: "system",
        senderName: "System",
        content: `You removed a participant from the meeting`,
        timestamp: new Date(),
        type: "system",
      },
    ]);
    
    console.log("🚫 Ban broadcast:", banData);
  }, [localRole, broadcast]);

  // Admit participant from waiting room (host/cohost only)
  const admitParticipant = useCallback((peerId: string) => {
    if (localRole !== "host" && localRole !== "cohost" && !isHost) return;
    
    const action: WaitingRoomAction = {
      type: "admit",
      peerId,
      actionBy: myPeerIdRef.current || "host",
    };
    
    broadcast("waiting-room-action", action);
    admittedPeersRef.current.add(peerId);
    setWaitingParticipants((prev) => prev.filter(p => p.peerId !== peerId));
    
    // Now connect to the admitted peer
    setTimeout(() => {
      connectToPeer(peerId);
    }, 500);
    
    console.log("✅ Admitted participant:", peerId);
  }, [localRole, isHost, broadcast, connectToPeer]);

  // Deny participant from waiting room (host/cohost only)
  const denyParticipant = useCallback((peerId: string) => {
    if (localRole !== "host" && localRole !== "cohost" && !isHost) return;
    
    const action: WaitingRoomAction = {
      type: "deny",
      peerId,
      actionBy: myPeerIdRef.current || "host",
    };
    
    broadcast("waiting-room-action", action);
    setWaitingParticipants((prev) => prev.filter(p => p.peerId !== peerId));
    
    console.log("❌ Denied participant:", peerId);
  }, [localRole, isHost, broadcast]);

  // Admit all waiting participants
  const admitAllParticipants = useCallback(() => {
    waitingParticipants.forEach((p) => admitParticipant(p.peerId));
  }, [waitingParticipants, admitParticipant]);

  // Start breakout rooms (host only)
  const startBreakoutRooms = useCallback((rooms: BreakoutRoom[]) => {
    if (localRole !== "host" && localRole !== "cohost") return;
    
    const action: BreakoutAction = {
      type: "start",
      rooms,
      actionBy: myPeerIdRef.current || "host",
    };
    
    setBreakoutConfig({ rooms, isActive: true });
    broadcast("breakout-action", action);
    console.log("🏠 Started breakout rooms:", rooms);
  }, [localRole, broadcast]);

  // End breakout rooms (host only)
  const endBreakoutRooms = useCallback(() => {
    if (localRole !== "host" && localRole !== "cohost") return;
    
    const action: BreakoutAction = {
      type: "end",
      actionBy: myPeerIdRef.current || "host",
    };
    
    setBreakoutConfig(null);
    setAssignedBreakoutRoom(null);
    setIsInBreakoutRoom(false);
    broadcast("breakout-action", action);
    console.log("🏠 Ended breakout rooms");
  }, [localRole, broadcast]);

  // Broadcast message to all breakout rooms (host only)
  const broadcastToBreakoutRooms = useCallback((message: string) => {
    if (localRole !== "host" && localRole !== "cohost") return;
    
    const action: BreakoutAction = {
      type: "broadcast",
      message,
      actionBy: myPeerIdRef.current || "host",
    };
    
    broadcast("breakout-action", action);
    console.log("📢 Broadcast to breakout rooms:", message);
  }, [localRole, broadcast]);

  // Join assigned breakout room
  const joinBreakoutRoom = useCallback(() => {
    setIsInBreakoutRoom(true);
  }, []);

  // Return to main room
  const returnToMainRoom = useCallback(() => {
    setIsInBreakoutRoom(false);
  }, []);

  // Clear broadcast message
  const clearBreakoutBroadcast = useCallback(() => {
    setBreakoutBroadcastMessage(null);
  }, []);

  return {
    // State
    localStream,
    screenStream,
    participants: Array.from(participants.values()),
    participantCount: participants.size + 1,
    chatMessages,
    whiteboardActions,
    annotationActions,
    isConnected,
    isConnecting,
    error,
    audioEnabled,
    videoEnabled,
    isScreenSharing,
    handRaised,
    peerId: myPeerIdRef.current,
    roomId,
    pinnedState,
    localRole,
    isBanned,
    waitingParticipants,
    isInWaitingRoom,
    isAdmitted,
    waitingRoomDenied,
    breakoutConfig,
    assignedBreakoutRoom,
    isInBreakoutRoom,
    breakoutBroadcastMessage,
    
    // Actions
    initialize,
    toggleAudio,
    toggleVideo,
    startScreenShare,
    stopScreenShare,
    sendMessage,
    sendWhiteboardAction,
    sendAnnotationAction,
    toggleHandRaised,
    muteAllParticipants,
    broadcastPinState,
    changeParticipantRole,
    banParticipant,
    admitParticipant,
    denyParticipant,
    admitAllParticipants,
    startBreakoutRooms,
    endBreakoutRooms,
    broadcastToBreakoutRooms,
    joinBreakoutRoom,
    returnToMainRoom,
    clearBreakoutBroadcast,
    endSession,
  };
};

export default useWebRTC;
