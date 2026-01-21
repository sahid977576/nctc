import { useEffect, useRef, useCallback } from "react";

// Generate a simple ringtone using Web Audio API
const createRingtone = (audioContext: AudioContext): OscillatorNode[] => {
  const oscillators: OscillatorNode[] = [];
  
  // Create a pleasant two-tone ringtone pattern
  const frequencies = [523.25, 659.25]; // C5 and E5 notes
  
  frequencies.forEach((freq) => {
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(freq, audioContext.currentTime);
    
    gainNode.gain.setValueAtTime(0.15, audioContext.currentTime);
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillators.push(oscillator);
  });
  
  return oscillators;
};

export const useRingtone = () => {
  const audioContextRef = useRef<AudioContext | null>(null);
  const oscillatorsRef = useRef<OscillatorNode[]>([]);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const isPlayingRef = useRef(false);

  const startRingtone = useCallback(() => {
    if (isPlayingRef.current) return;
    
    try {
      // Create audio context on user gesture or programmatically
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      
      const audioContext = audioContextRef.current;
      
      // Resume audio context if suspended
      if (audioContext.state === "suspended") {
        audioContext.resume();
      }
      
      isPlayingRef.current = true;
      
      // Play ringtone in pattern: on for 1s, off for 1s
      const playTone = () => {
        if (!isPlayingRef.current) return;
        
        // Stop any existing oscillators
        oscillatorsRef.current.forEach(osc => {
          try {
            osc.stop();
            osc.disconnect();
          } catch (e) {
            // Ignore if already stopped
          }
        });
        
        // Create new oscillators
        const oscillators = createRingtone(audioContext);
        oscillatorsRef.current = oscillators;
        
        // Start playing
        oscillators.forEach(osc => osc.start());
        
        // Stop after 1 second
        setTimeout(() => {
          oscillators.forEach(osc => {
            try {
              osc.stop();
              osc.disconnect();
            } catch (e) {
              // Ignore if already stopped
            }
          });
        }, 1000);
      };
      
      // Play immediately
      playTone();
      
      // Repeat every 2 seconds (1s on, 1s off)
      intervalRef.current = setInterval(playTone, 2000);
      
    } catch (error) {
      console.error("Failed to play ringtone:", error);
    }
  }, []);

  const stopRingtone = useCallback(() => {
    isPlayingRef.current = false;
    
    // Clear interval
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    
    // Stop all oscillators
    oscillatorsRef.current.forEach(osc => {
      try {
        osc.stop();
        osc.disconnect();
      } catch (e) {
        // Ignore if already stopped
      }
    });
    oscillatorsRef.current = [];
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopRingtone();
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, [stopRingtone]);

  return { startRingtone, stopRingtone };
};

export default useRingtone;
