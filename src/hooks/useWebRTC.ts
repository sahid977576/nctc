import { useState, useRef, useCallback, useEffect } from "react";
import Peer, { MediaConnection, DataConnection } from "peerjs";
import { supabase } from "@/integrations/supabase/client";

export type ConnectionQuality = "good" | "medium" | "poor" | "disconnected";

export interface Participant {
  peerId: string;
  displayName: string;
  stream: MediaStream | null;
  audioEnabled: boolean;
  videoEnabled: boolean;
  isScreenShare?: boolean;
  connectionQuality?: ConnectionQuality;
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

interface UseWebRTCProps {
  roomId: string;
  displayName: string;
  isHost: boolean;
  onParticipantJoined?: (participant: Participant) => void;
  onParticipantLeft?: (peerId: string) => void;
}

export const useWebRTC = ({
  roomId,
  displayName,
  isHost,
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
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [handRaised, setHandRaised] = useState(false);

  const mediaConnectionsRef = useRef<Map<string, MediaConnection>>(new Map());
  const dataConnectionsRef = useRef<Map<string, DataConnection>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const connectionQualityIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Fetch profile name from database
  const fetchProfileName = useCallback(async (peerId: string): Promise<string> => {
    // If it's a host, they send their name via data channel
    // For now, return a generic name that will be updated via data channel
    return peerId.includes("-host") ? "Teacher" : "Student";
  }, []);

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

      // Determine quality based on packet loss and RTT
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

  // Generate unique peer ID based on room and role
  const generatePeerId = useCallback(() => {
    const uniqueId = Math.random().toString(36).substring(2, 8);
    return isHost ? `${roomId}-host-${uniqueId}` : `${roomId}-guest-${uniqueId}`;
  }, [roomId, isHost]);

  // Get the host peer ID for a room
  const getHostPeerId = useCallback(() => {
    return `${roomId}-host`;
  }, [roomId]);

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
  const broadcast = useCallback((type: string, data: any) => {
    dataConnectionsRef.current.forEach((conn) => {
      if (conn.open) {
        conn.send({ type, data, sender: peer?.id, senderName: displayName });
      }
    });
  }, [peer?.id, displayName]);

  // Handle incoming data connection
  const handleDataConnection = useCallback((conn: DataConnection) => {
    conn.on("open", () => {
      console.log("Data connection opened with:", conn.peer);
      dataConnectionsRef.current.set(conn.peer, conn);
      
      // Send participant info
      conn.send({
        type: "participant-info",
        data: {
          displayName,
          audioEnabled,
          videoEnabled,
          isHost,
        },
        sender: peer?.id,
        senderName: displayName,
      });
    });

    conn.on("data", (message: any) => {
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
        // Host muted everyone
        if (localStreamRef.current) {
          localStreamRef.current.getAudioTracks().forEach((track) => {
            track.enabled = false;
          });
          setAudioEnabled(false);
        }
      } else if (message.type === "peer-list" && !isHost) {
        // Received list of other peers from host, connect to them
        const peerList: string[] = message.data;
        peerList.forEach((peerId) => {
          if (peerId !== peer?.id && !mediaConnectionsRef.current.has(peerId)) {
            connectToPeer(peerId);
          }
        });
      } else if (message.type === "whiteboard") {
        // Received whiteboard action from another participant
        const action: WhiteboardAction = { ...message.data, sender: message.sender };
        setWhiteboardActions((prev) => [...prev, action]);
      } else if (message.type === "annotation") {
        // Received screen annotation action from another participant
        const action: AnnotationAction = { ...message.data, sender: message.sender };
        setAnnotationActions((prev) => [...prev, action]);
      }
    });

    conn.on("close", () => {
      dataConnectionsRef.current.delete(conn.peer);
    });
  }, [displayName, audioEnabled, videoEnabled, isHost, peer?.id]);

  // Add a participant from a stream
  const addParticipant = useCallback((peerId: string, stream: MediaStream, displayNameFromData?: string) => {
    console.log("Adding participant:", peerId, "with stream tracks:", stream.getTracks().length);
    
    const participant: Participant = {
      peerId: peerId,
      displayName: displayNameFromData || (peerId.includes("-host") ? "Teacher" : "Student"),
      stream: stream,
      audioEnabled: stream.getAudioTracks().some(t => t.enabled),
      videoEnabled: stream.getVideoTracks().some(t => t.enabled),
      connectionQuality: "good",
    };
    
    setParticipants((prev) => {
      const updated = new Map(prev);
      // Preserve existing display name if we already have it from data channel
      const existing = updated.get(peerId);
      if (existing?.displayName && existing.displayName !== "Teacher" && existing.displayName !== "Student") {
        participant.displayName = existing.displayName;
      }
      updated.set(peerId, participant);
      return updated;
    });
    
    onParticipantJoined?.(participant);
  }, [onParticipantJoined]);

  // Remove a participant
  const removeParticipant = useCallback((peerId: string) => {
    console.log("Removing participant:", peerId);
    mediaConnectionsRef.current.delete(peerId);
    setParticipants((prev) => {
      const updated = new Map(prev);
      updated.delete(peerId);
      return updated;
    });
    onParticipantLeft?.(peerId);
  }, [onParticipantLeft]);

  // Setup handlers for a media call (works for both incoming and outgoing)
  const setupMediaCallHandlers = useCallback((call: MediaConnection, isOutgoing: boolean = false) => {
    console.log(`Setting up ${isOutgoing ? 'outgoing' : 'incoming'} call handlers for:`, call.peer);
    
    call.on("stream", (remoteStream) => {
      console.log("✅ Received remote stream from:", call.peer, "tracks:", remoteStream.getTracks().length);
      
      // Make sure we add the participant with their stream
      setParticipants((prev) => {
        const updated = new Map(prev);
        const existing = updated.get(call.peer);
        const participant: Participant = {
          peerId: call.peer,
          displayName: existing?.displayName || (call.peer.includes("-host") ? "Teacher" : "Student"),
          stream: remoteStream,
          audioEnabled: remoteStream.getAudioTracks().some(t => t.enabled),
          videoEnabled: remoteStream.getVideoTracks().some(t => t.enabled),
          connectionQuality: "good",
        };
        updated.set(call.peer, participant);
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
      console.log("Call closed with:", call.peer);
      removeParticipant(call.peer);
    });

    call.on("error", (err) => {
      console.error("Call error with:", call.peer, err);
      // Don't remove on error - might be temporary
    });

    mediaConnectionsRef.current.set(call.peer, call);
  }, [onParticipantJoined, removeParticipant]);

  // Handle incoming media connection (someone is calling us)
  const handleIncomingCall = useCallback((call: MediaConnection) => {
    console.log("📞 Incoming call from:", call.peer);
    
    // Check if we already have a connection to this peer
    if (mediaConnectionsRef.current.has(call.peer)) {
      console.log("Already have connection to:", call.peer, "- closing duplicate");
      // Keep existing connection
      return;
    }
    
    // Answer with local stream
    if (localStreamRef.current) {
      console.log("Answering call with local stream, tracks:", localStreamRef.current.getTracks().length);
      call.answer(localStreamRef.current);
    } else {
      console.warn("⚠️ No local stream to answer with!");
      // Try to get media again
      navigator.mediaDevices.getUserMedia({ audio: true, video: true })
        .then(stream => {
          localStreamRef.current = stream;
          setLocalStream(stream);
          call.answer(stream);
        })
        .catch(err => {
          console.error("Failed to get media for answering:", err);
          call.answer(); // Answer without stream as fallback
        });
    }

    setupMediaCallHandlers(call, false);
  }, [setupMediaCallHandlers]);

  // Connect to a specific peer (we are calling them)
  const connectToPeer = useCallback((peerId: string) => {
    if (!peer) {
      console.warn("Cannot connect: peer not ready");
      return;
    }
    
    if (!localStreamRef.current) {
      console.warn("Cannot connect: localStream not ready");
      return;
    }
    
    if (mediaConnectionsRef.current.has(peerId)) {
      console.log("Already connected to:", peerId);
      return;
    }
    
    console.log("📞 Connecting to peer:", peerId);
    
    // Data connection first
    if (!dataConnectionsRef.current.has(peerId)) {
      const dataConn = peer.connect(peerId, { reliable: true });
      handleDataConnection(dataConn);
    }
    
    // Media connection - call the peer
    const mediaConn = peer.call(peerId, localStreamRef.current);
    if (!mediaConn) {
      console.error("Failed to create media connection to:", peerId);
      return;
    }
    console.log("Calling peer:", peerId, "with stream tracks:", localStreamRef.current.getTracks().length);
    setupMediaCallHandlers(mediaConn, true);
  }, [peer, handleDataConnection, setupMediaCallHandlers]);

  // Initialize peer connection
  const initialize = useCallback(async () => {
    try {
      setIsConnecting(true);
      setError(null);

      // Get media first
      const stream = await initializeMedia();
      
      // Create peer with PeerJS cloud
      const peerId = isHost ? `${roomId}-host` : generatePeerId();
      console.log("Creating peer with ID:", peerId);
      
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

      newPeer.on("open", (id) => {
        console.log("Peer connected with ID:", id);
        setPeer(newPeer);
        setIsConnected(true);
        setIsConnecting(false);
        
        // If not host, connect to host
        if (!isHost) {
          const hostPeerId = getHostPeerId();
          setTimeout(() => connectToPeer(hostPeerId), 500);
        }
        
        setChatMessages([{
          id: Date.now().toString(),
          sender: "system",
          senderName: "System",
          content: isHost ? "You started the class. Share the Room ID with students." : "You joined the class.",
          timestamp: new Date(),
          type: "system",
        }]);
      });

      newPeer.on("call", (call) => {
        handleIncomingCall(call);
        
        // If host, share peer list with new participant so they can connect to others
        if (isHost) {
          setTimeout(() => {
            const peerList = Array.from(mediaConnectionsRef.current.keys());
            const dataConn = dataConnectionsRef.current.get(call.peer);
            if (dataConn && dataConn.open) {
              dataConn.send({
                type: "peer-list",
                data: peerList.filter((p) => p !== call.peer),
                sender: newPeer.id,
                senderName: displayName,
              });
            }
          }, 1000);
        }
      });

      newPeer.on("connection", (conn) => {
        handleDataConnection(conn);
        
        setChatMessages((prev) => [
          ...prev,
          {
            id: Date.now().toString(),
            sender: "system",
            senderName: "System",
            content: `A participant is joining...`,
            timestamp: new Date(),
            type: "system",
          },
        ]);
      });

      newPeer.on("error", (err) => {
        console.error("Peer error:", err);
        
        if (err.type === "unavailable-id") {
          if (isHost) {
            setError("A class is already running with this Room ID. Please use a different ID.");
          } else {
            setError("Could not connect. The class may not have started yet.");
          }
        } else if (err.type === "peer-unavailable") {
          setError("The host is not available. Please check the Room ID and try again.");
        } else {
          setError(`Connection error: ${err.message}`);
        }
        
        setIsConnecting(false);
      });

      newPeer.on("disconnected", () => {
        console.log("Peer disconnected");
        setIsConnected(false);
        
        // Try to reconnect
        if (!newPeer.destroyed) {
          setTimeout(() => newPeer.reconnect(), 1000);
        }
      });

      return newPeer;
    } catch (err: any) {
      console.error("Initialization error:", err);
      setError(err.message || "Failed to initialize");
      setIsConnecting(false);
      throw err;
    }
  }, [roomId, displayName, isHost, generatePeerId, getHostPeerId, initializeMedia, handleIncomingCall, handleDataConnection, connectToPeer]);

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

  // Start screen sharing
  const startScreenShare = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });
      
      screenStreamRef.current = stream;
      setScreenStream(stream);
      setIsScreenSharing(true);
      
      // Replace video track in all connections
      const videoTrack = stream.getVideoTracks()[0];
      mediaConnectionsRef.current.forEach((call) => {
        const sender = call.peerConnection?.getSenders().find(
          (s) => s.track?.kind === "video"
        );
        if (sender) {
          sender.replaceTrack(videoTrack);
        }
      });
      
      // Handle when user stops sharing via browser UI
      videoTrack.onended = () => {
        stopScreenShare();
      };
      
      return stream;
    } catch (err) {
      console.error("Screen share failed:", err);
      throw err;
    }
  }, []);

  // Stop screen sharing
  const stopScreenShare = useCallback(() => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => track.stop());
      screenStreamRef.current = null;
      setScreenStream(null);
      setIsScreenSharing(false);
      
      // Restore camera video track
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
        sender: peer?.id || "me",
        senderName: displayName,
        content,
        timestamp: new Date(),
        type: "text",
      },
    ]);
  }, [broadcast, peer?.id, displayName]);

  // Toggle hand raised
  const toggleHandRaised = useCallback(() => {
    const newState = !handRaised;
    setHandRaised(newState);
    broadcast("hand-raised", newState);
    
    setChatMessages((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        sender: peer?.id || "me",
        senderName: displayName,
        content: `You ${newState ? "raised" : "lowered"} your hand`,
        timestamp: new Date(),
        type: "system",
      },
    ]);
  }, [handRaised, broadcast, peer?.id, displayName]);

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

  // End session
  const endSession = useCallback(() => {
    console.log("Ending session...");
    
    // Clear connection quality monitoring
    if (connectionQualityIntervalRef.current) {
      clearInterval(connectionQualityIntervalRef.current);
      connectionQualityIntervalRef.current = null;
    }
    
    // Stop all tracks
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => track.stop());
    }
    
    // Close all connections
    mediaConnectionsRef.current.forEach((call) => call.close());
    dataConnectionsRef.current.forEach((conn) => conn.close());
    
    // Destroy peer
    if (peer && !peer.destroyed) {
      peer.destroy();
    }
    
    setLocalStream(null);
    setScreenStream(null);
    setParticipants(new Map());
    setIsConnected(false);
    setPeer(null);
  }, [peer]);

  // Start connection quality monitoring when connected
  useEffect(() => {
    if (isConnected && participants.size > 0) {
      // Update quality every 5 seconds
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

  return {
    // State
    localStream,
    screenStream,
    participants: Array.from(participants.values()),
    participantCount: participants.size + 1, // Include self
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
    peerId: peer?.id || null,
    roomId,
    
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
    endSession,
  };
};

export default useWebRTC;
