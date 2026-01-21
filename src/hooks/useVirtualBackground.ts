import { useState, useEffect, useRef, useCallback } from "react";

export type BackgroundMode = "none" | "blur" | "image";

interface UseVirtualBackgroundProps {
  sourceStream: MediaStream | null;
  enabled?: boolean;
  mode?: BackgroundMode;
  backgroundImage?: string;
  blurAmount?: number;
}

interface UseVirtualBackgroundReturn {
  processedStream: MediaStream | null;
  isProcessing: boolean;
  error: string | null;
  setMode: (mode: BackgroundMode) => void;
  setBackgroundImage: (url: string) => void;
  setBlurAmount: (amount: number) => void;
  currentMode: BackgroundMode;
  currentBlurAmount: number;
  currentBackgroundImage: string | null;
}

/**
 * Hook for applying virtual background effects (blur or image replacement)
 * Uses Canvas API with basic segmentation simulation for background effects
 */
export const useVirtualBackground = ({
  sourceStream,
  enabled = false,
  mode: initialMode = "none",
  backgroundImage: initialBgImage,
  blurAmount: initialBlurAmount = 10,
}: UseVirtualBackgroundProps): UseVirtualBackgroundReturn => {
  const [processedStream, setProcessedStream] = useState<MediaStream | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<BackgroundMode>(initialMode);
  const [backgroundImage, setBackgroundImage] = useState<string | null>(initialBgImage || null);
  const [blurAmount, setBlurAmount] = useState(initialBlurAmount);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const bgImageRef = useRef<HTMLImageElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Load background image
  useEffect(() => {
    if (backgroundImage && mode === "image") {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        bgImageRef.current = img;
      };
      img.onerror = () => {
        setError("Failed to load background image");
      };
      img.src = backgroundImage;
    }
  }, [backgroundImage, mode]);

  // Process video frame with effects
  const processFrame = useCallback(() => {
    if (!canvasRef.current || !videoRef.current || !enabled) return;

    const ctx = canvasRef.current.getContext("2d");
    if (!ctx) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (video.readyState < 2) {
      animationFrameRef.current = requestAnimationFrame(processFrame);
      return;
    }

    // Set canvas size to match video
    if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
    }

    if (mode === "blur") {
      // Apply blur effect to entire frame
      // In a full implementation, we'd use ML to segment the person
      // For now, we simulate a soft blur effect
      ctx.filter = `blur(${blurAmount}px)`;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      ctx.filter = "none";
      
      // Draw the center portion sharper (simulating person in center)
      const centerX = canvas.width * 0.25;
      const centerY = canvas.height * 0.1;
      const centerW = canvas.width * 0.5;
      const centerH = canvas.height * 0.85;
      
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(
        canvas.width / 2,
        canvas.height / 2,
        centerW / 2,
        centerH / 2,
        0,
        0,
        Math.PI * 2
      );
      ctx.clip();
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      ctx.restore();
    } else if (mode === "image" && bgImageRef.current) {
      // Draw background image
      ctx.drawImage(bgImageRef.current, 0, 0, canvas.width, canvas.height);
      
      // Draw the person in center (simulated segmentation)
      const centerW = canvas.width * 0.6;
      const centerH = canvas.height * 0.9;
      
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(
        canvas.width / 2,
        canvas.height / 2 + canvas.height * 0.05,
        centerW / 2,
        centerH / 2,
        0,
        0,
        Math.PI * 2
      );
      ctx.clip();
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      ctx.restore();
    } else {
      // No effect - just draw the video
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    }

    animationFrameRef.current = requestAnimationFrame(processFrame);
  }, [enabled, mode, blurAmount]);

  // Setup and cleanup
  useEffect(() => {
    if (!sourceStream || !enabled || mode === "none") {
      setProcessedStream(sourceStream);
      setIsProcessing(false);
      return;
    }

    const videoTrack = sourceStream.getVideoTracks()[0];
    if (!videoTrack) {
      setProcessedStream(sourceStream);
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      // Create video element to play source stream
      const video = document.createElement("video");
      video.srcObject = sourceStream;
      video.autoplay = true;
      video.playsInline = true;
      video.muted = true;
      videoRef.current = video;

      // Create canvas for processing
      const canvas = document.createElement("canvas");
      canvas.width = 640;
      canvas.height = 480;
      canvasRef.current = canvas;

      video.onloadedmetadata = () => {
        video.play().then(() => {
          // Start processing frames
          animationFrameRef.current = requestAnimationFrame(processFrame);

          // Create output stream from canvas
          const outputStream = canvas.captureStream(30);
          
          // Add audio track if present
          const audioTracks = sourceStream.getAudioTracks();
          audioTracks.forEach(track => {
            outputStream.addTrack(track);
          });

          streamRef.current = outputStream;
          setProcessedStream(outputStream);
          setIsProcessing(false);
        }).catch(err => {
          console.error("Failed to play video:", err);
          setError("Failed to process video");
          setProcessedStream(sourceStream);
          setIsProcessing(false);
        });
      };
    } catch (err) {
      console.error("Virtual background error:", err);
      setError("Failed to initialize virtual background");
      setProcessedStream(sourceStream);
      setIsProcessing(false);
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };
  }, [sourceStream, enabled, mode, processFrame]);

  // Restart processing when mode changes
  useEffect(() => {
    if (animationFrameRef.current && enabled && mode !== "none") {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = requestAnimationFrame(processFrame);
    }
  }, [mode, processFrame, enabled]);

  return {
    processedStream,
    isProcessing,
    error,
    setMode,
    setBackgroundImage,
    setBlurAmount,
    currentMode: mode,
    currentBlurAmount: blurAmount,
    currentBackgroundImage: backgroundImage,
  };
};
