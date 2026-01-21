import { useState, useCallback, useEffect, useRef } from "react";

interface UsePictureInPictureProps {
  onEnter?: () => void;
  onLeave?: () => void;
}

interface UsePictureInPictureReturn {
  isPipSupported: boolean;
  isPipActive: boolean;
  requestPip: (videoElement: HTMLVideoElement) => Promise<void>;
  exitPip: () => Promise<void>;
  togglePip: (videoElement: HTMLVideoElement) => Promise<void>;
  pipWindow: PictureInPictureWindow | null;
}

/**
 * Hook for managing Picture-in-Picture mode for video elements
 */
export const usePictureInPicture = ({
  onEnter,
  onLeave,
}: UsePictureInPictureProps = {}): UsePictureInPictureReturn => {
  const [isPipActive, setIsPipActive] = useState(false);
  const [pipWindow, setPipWindow] = useState<PictureInPictureWindow | null>(null);
  const activeVideoRef = useRef<HTMLVideoElement | null>(null);

  // Check if PiP is supported
  const isPipSupported = 
    typeof document !== "undefined" && 
    "pictureInPictureEnabled" in document && 
    document.pictureInPictureEnabled;

  // Request PiP for a video element
  const requestPip = useCallback(async (videoElement: HTMLVideoElement) => {
    if (!isPipSupported) {
      console.warn("Picture-in-Picture is not supported in this browser");
      return;
    }

    try {
      // Exit any existing PiP first
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      }

      // Check if video is ready
      if (videoElement.readyState < 2) {
        await new Promise<void>((resolve) => {
          const onLoaded = () => {
            videoElement.removeEventListener("loadedmetadata", onLoaded);
            resolve();
          };
          videoElement.addEventListener("loadedmetadata", onLoaded);
        });
      }

      const pipWin = await videoElement.requestPictureInPicture();
      activeVideoRef.current = videoElement;
      setPipWindow(pipWin);
      setIsPipActive(true);
      onEnter?.();
    } catch (err) {
      console.error("Failed to enter Picture-in-Picture:", err);
    }
  }, [isPipSupported, onEnter]);

  // Exit PiP mode
  const exitPip = useCallback(async () => {
    if (!document.pictureInPictureElement) return;

    try {
      await document.exitPictureInPicture();
      setPipWindow(null);
      setIsPipActive(false);
      activeVideoRef.current = null;
      onLeave?.();
    } catch (err) {
      console.error("Failed to exit Picture-in-Picture:", err);
    }
  }, [onLeave]);

  // Toggle PiP mode
  const togglePip = useCallback(async (videoElement: HTMLVideoElement) => {
    if (document.pictureInPictureElement === videoElement) {
      await exitPip();
    } else {
      await requestPip(videoElement);
    }
  }, [requestPip, exitPip]);

  // Listen for PiP events
  useEffect(() => {
    const handleEnterPip = () => {
      setIsPipActive(true);
    };

    const handleLeavePip = () => {
      setIsPipActive(false);
      setPipWindow(null);
      activeVideoRef.current = null;
      onLeave?.();
    };

    document.addEventListener("enterpictureinpicture", handleEnterPip);
    document.addEventListener("leavepictureinpicture", handleLeavePip);

    return () => {
      document.removeEventListener("enterpictureinpicture", handleEnterPip);
      document.removeEventListener("leavepictureinpicture", handleLeavePip);
    };
  }, [onLeave]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (document.pictureInPictureElement) {
        document.exitPictureInPicture().catch(() => {});
      }
    };
  }, []);

  return {
    isPipSupported,
    isPipActive,
    requestPip,
    exitPip,
    togglePip,
    pipWindow,
  };
};
