import { useState, useRef, useCallback } from "react";

interface UseRecordingProps {
  localStream: MediaStream | null;
  onRecordingComplete?: (blob: Blob) => void;
}

interface RecordingState {
  isRecording: boolean;
  isPaused: boolean;
  duration: number;
  error: string | null;
}

export const useRecording = ({ localStream, onRecordingComplete }: UseRecordingProps) => {
  const [state, setState] = useState<RecordingState>({
    isRecording: false,
    isPaused: false,
    duration: 0,
    error: null,
  });

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const durationIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  // Create a combined stream from multiple video elements and audio
  const createCombinedStream = useCallback((
    videoElements: HTMLVideoElement[],
    audioStream: MediaStream | null
  ): MediaStream => {
    // Create canvas for compositing
    const canvas = document.createElement("canvas");
    canvas.width = 1280;
    canvas.height = 720;
    canvasRef.current = canvas;
    const ctx = canvas.getContext("2d")!;

    // Calculate grid layout
    const cols = Math.ceil(Math.sqrt(videoElements.length));
    const rows = Math.ceil(videoElements.length / cols);
    const cellWidth = canvas.width / cols;
    const cellHeight = canvas.height / rows;

    // Draw all videos to canvas in a loop
    const drawFrame = () => {
      ctx.fillStyle = "#1a1a1a";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      videoElements.forEach((video, index) => {
        if (video.readyState >= 2) {
          const col = index % cols;
          const row = Math.floor(index / cols);
          const x = col * cellWidth;
          const y = row * cellHeight;

          // Draw video maintaining aspect ratio
          const videoAspect = video.videoWidth / video.videoHeight;
          const cellAspect = cellWidth / cellHeight;

          let drawWidth = cellWidth;
          let drawHeight = cellHeight;
          let offsetX = 0;
          let offsetY = 0;

          if (videoAspect > cellAspect) {
            drawHeight = cellWidth / videoAspect;
            offsetY = (cellHeight - drawHeight) / 2;
          } else {
            drawWidth = cellHeight * videoAspect;
            offsetX = (cellWidth - drawWidth) / 2;
          }

          ctx.drawImage(video, x + offsetX, y + offsetY, drawWidth, drawHeight);
        }
      });

      animationFrameRef.current = requestAnimationFrame(drawFrame);
    };

    drawFrame();

    // Create stream from canvas
    const canvasStream = canvas.captureStream(30);

    // Add audio track if available
    if (audioStream) {
      const audioTracks = audioStream.getAudioTracks();
      audioTracks.forEach(track => {
        canvasStream.addTrack(track.clone());
      });
    }

    return canvasStream;
  }, []);

  // Start recording
  const startRecording = useCallback(async (
    videoElements?: HTMLVideoElement[],
    audioStream?: MediaStream
  ) => {
    try {
      setState(prev => ({ ...prev, error: null }));

      let streamToRecord: MediaStream;

      if (videoElements && videoElements.length > 0) {
        // Create combined stream from multiple videos
        streamToRecord = createCombinedStream(videoElements, audioStream || localStream);
      } else if (localStream) {
        // Record just local stream
        streamToRecord = localStream;
      } else {
        throw new Error("No stream available to record");
      }

      // Check for supported mime types
      const mimeTypes = [
        "video/webm;codecs=vp9,opus",
        "video/webm;codecs=vp8,opus",
        "video/webm",
        "video/mp4",
      ];

      let selectedMimeType = "";
      for (const type of mimeTypes) {
        if (MediaRecorder.isTypeSupported(type)) {
          selectedMimeType = type;
          break;
        }
      }

      if (!selectedMimeType) {
        throw new Error("No supported video format found");
      }

      const mediaRecorder = new MediaRecorder(streamToRecord, {
        mimeType: selectedMimeType,
        videoBitsPerSecond: 2500000, // 2.5 Mbps
      });

      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: selectedMimeType });
        onRecordingComplete?.(blob);

        // Stop canvas animation
        if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current);
        }
      };

      mediaRecorder.onerror = (e) => {
        console.error("MediaRecorder error:", e);
        setState(prev => ({ ...prev, error: "Recording failed", isRecording: false }));
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start(1000); // Collect data every second

      // Start duration timer
      durationIntervalRef.current = setInterval(() => {
        setState(prev => ({ ...prev, duration: prev.duration + 1 }));
      }, 1000);

      setState(prev => ({ ...prev, isRecording: true, duration: 0 }));
    } catch (err: any) {
      console.error("Failed to start recording:", err);
      setState(prev => ({ ...prev, error: err.message }));
    }
  }, [localStream, createCombinedStream, onRecordingComplete]);

  // Pause recording
  const pauseRecording = useCallback(() => {
    if (mediaRecorderRef.current && state.isRecording && !state.isPaused) {
      mediaRecorderRef.current.pause();
      if (durationIntervalRef.current) {
        clearInterval(durationIntervalRef.current);
      }
      setState(prev => ({ ...prev, isPaused: true }));
    }
  }, [state.isRecording, state.isPaused]);

  // Resume recording
  const resumeRecording = useCallback(() => {
    if (mediaRecorderRef.current && state.isRecording && state.isPaused) {
      mediaRecorderRef.current.resume();
      durationIntervalRef.current = setInterval(() => {
        setState(prev => ({ ...prev, duration: prev.duration + 1 }));
      }, 1000);
      setState(prev => ({ ...prev, isPaused: false }));
    }
  }, [state.isRecording, state.isPaused]);

  // Stop recording
  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && state.isRecording) {
      mediaRecorderRef.current.stop();

      if (durationIntervalRef.current) {
        clearInterval(durationIntervalRef.current);
      }

      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }

      setState(prev => ({ ...prev, isRecording: false, isPaused: false }));
    }
  }, [state.isRecording]);

  // Download recording
  const downloadRecording = useCallback((blob: Blob, filename?: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename || `recording-${new Date().toISOString().slice(0, 10)}.webm`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, []);

  // Format duration as MM:SS
  const formatDuration = useCallback((seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }, []);

  return {
    ...state,
    formattedDuration: formatDuration(state.duration),
    startRecording,
    pauseRecording,
    resumeRecording,
    stopRecording,
    downloadRecording,
  };
};

export default useRecording;
