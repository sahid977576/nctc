import { useState, useEffect, useRef, useCallback } from "react";

interface AudioAnalysis {
  peerId: string;
  volume: number;
  isSpeaking: boolean;
}

interface UseActiveSpeakerProps {
  localStream: MediaStream | null;
  localPeerId: string | null;
  participants: Array<{
    peerId: string;
    stream: MediaStream | null;
  }>;
  threshold?: number; // Volume threshold to consider as speaking (0-100)
  debounceMs?: number; // Debounce time before changing active speaker
}

export const useActiveSpeaker = ({
  localStream,
  localPeerId,
  participants,
  threshold = 10,
  debounceMs = 300,
}: UseActiveSpeakerProps) => {
  const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>(null);
  const [speakingPeers, setSpeakingPeers] = useState<Set<string>>(new Set());
  const [audioLevels, setAudioLevels] = useState<Map<string, number>>(new Map());

  const audioContextRef = useRef<AudioContext | null>(null);
  const analyzersRef = useRef<Map<string, AnalyserNode>>(new Map());
  const sourceNodesRef = useRef<Map<string, MediaStreamAudioSourceNode>>(new Map());
  const animationFrameRef = useRef<number | null>(null);
  const lastSpeakerChangeRef = useRef<number>(0);
  const lastActiveSpeakerRef = useRef<string | null>(null);

  // Initialize audio context
  const initAudioContext = useCallback(() => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    return audioContextRef.current;
  }, []);

  // Setup analyzer for a stream
  const setupAnalyzer = useCallback((peerId: string, stream: MediaStream) => {
    try {
      const audioContext = initAudioContext();
      
      // Clean up existing analyzer for this peer
      const existingSource = sourceNodesRef.current.get(peerId);
      if (existingSource) {
        try {
          existingSource.disconnect();
        } catch (e) {
          // Ignore disconnect errors
        }
        sourceNodesRef.current.delete(peerId);
      }
      analyzersRef.current.delete(peerId);

      // Check if stream has audio tracks
      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) {
        return;
      }

      // Create new analyzer
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.8;

      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);

      analyzersRef.current.set(peerId, analyser);
      sourceNodesRef.current.set(peerId, source);
    } catch (error) {
      console.error("Error setting up audio analyzer for peer:", peerId, error);
    }
  }, [initAudioContext]);

  // Get volume level from analyzer (0-100)
  const getVolume = useCallback((analyser: AnalyserNode): number => {
    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(dataArray);
    
    // Calculate average volume
    let sum = 0;
    for (let i = 0; i < dataArray.length; i++) {
      sum += dataArray[i];
    }
    const average = sum / dataArray.length;
    
    // Normalize to 0-100
    return Math.min(100, (average / 128) * 100);
  }, []);

  // Analyze all audio streams
  const analyzeAudio = useCallback(() => {
    const now = Date.now();
    const newLevels = new Map<string, number>();
    const newSpeaking = new Set<string>();
    let loudestPeer: string | null = null;
    let loudestVolume = 0;

    analyzersRef.current.forEach((analyser, peerId) => {
      const volume = getVolume(analyser);
      newLevels.set(peerId, volume);

      if (volume > threshold) {
        newSpeaking.add(peerId);
        
        if (volume > loudestVolume) {
          loudestVolume = volume;
          loudestPeer = peerId;
        }
      }
    });

    setAudioLevels(newLevels);
    setSpeakingPeers(newSpeaking);

    // Debounce active speaker changes to prevent flickering
    if (loudestPeer !== lastActiveSpeakerRef.current) {
      if (now - lastSpeakerChangeRef.current > debounceMs) {
        lastActiveSpeakerRef.current = loudestPeer;
        lastSpeakerChangeRef.current = now;
        setActiveSpeakerId(loudestPeer);
      }
    }

    animationFrameRef.current = requestAnimationFrame(analyzeAudio);
  }, [getVolume, threshold, debounceMs]);

  // Setup local stream analyzer
  useEffect(() => {
    if (localStream && localPeerId) {
      setupAnalyzer(localPeerId, localStream);
    }
  }, [localStream, localPeerId, setupAnalyzer]);

  // Setup analyzers for all participants
  useEffect(() => {
    participants.forEach(({ peerId, stream }) => {
      if (stream && !analyzersRef.current.has(peerId)) {
        setupAnalyzer(peerId, stream);
      }
    });

    // Cleanup analyzers for removed participants
    const currentPeerIds = new Set(participants.map(p => p.peerId));
    if (localPeerId) {
      currentPeerIds.add(localPeerId);
    }

    analyzersRef.current.forEach((_, peerId) => {
      if (!currentPeerIds.has(peerId)) {
        const source = sourceNodesRef.current.get(peerId);
        if (source) {
          try {
            source.disconnect();
          } catch (e) {
            // Ignore
          }
        }
        analyzersRef.current.delete(peerId);
        sourceNodesRef.current.delete(peerId);
      }
    });
  }, [participants, localPeerId, setupAnalyzer]);

  // Start/stop audio analysis loop
  useEffect(() => {
    if (analyzersRef.current.size > 0) {
      analyzeAudio();
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [analyzeAudio]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }

      sourceNodesRef.current.forEach((source) => {
        try {
          source.disconnect();
        } catch (e) {
          // Ignore
        }
      });

      if (audioContextRef.current && audioContextRef.current.state !== "closed") {
        audioContextRef.current.close().catch(() => {});
      }

      analyzersRef.current.clear();
      sourceNodesRef.current.clear();
    };
  }, []);

  return {
    activeSpeakerId,
    speakingPeers,
    audioLevels,
    isSpeaking: useCallback((peerId: string) => speakingPeers.has(peerId), [speakingPeers]),
    getAudioLevel: useCallback((peerId: string) => audioLevels.get(peerId) ?? 0, [audioLevels]),
  };
};

export default useActiveSpeaker;
