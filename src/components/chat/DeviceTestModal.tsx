import { useState, useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { 
  Video, 
  VideoOff, 
  Mic, 
  MicOff, 
  Check, 
  X, 
  Volume2,
  RefreshCw,
  Phone,
  Settings
} from "lucide-react";
import { cn } from "@/lib/utils";

interface DeviceTestModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProceed: () => void;
  callType: "video" | "audio";
  contactName: string;
}

type DeviceStatus = "testing" | "success" | "error" | "idle";

const DeviceTestModal = ({
  isOpen,
  onClose,
  onProceed,
  callType,
  contactName,
}: DeviceTestModalProps) => {
  const [cameraStatus, setCameraStatus] = useState<DeviceStatus>("idle");
  const [micStatus, setMicStatus] = useState<DeviceStatus>("idle");
  const [audioLevel, setAudioLevel] = useState(0);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const stopAllStreams = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
  };

  const testCamera = async () => {
    setCameraStatus("testing");
    setCameraError(null);
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: { ideal: 640 },
          height: { ideal: 480 }
        } 
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      
      // Keep video stream for preview
      if (streamRef.current) {
        // Add video tracks to existing stream
        stream.getVideoTracks().forEach(track => {
          streamRef.current?.addTrack(track);
        });
      } else {
        streamRef.current = stream;
      }
      
      setCameraStatus("success");
    } catch (error: any) {
      console.error("Camera test failed:", error);
      setCameraStatus("error");
      
      if (error.name === "NotAllowedError") {
        setCameraError("Camera access denied. Please allow camera permissions.");
      } else if (error.name === "NotFoundError") {
        setCameraError("No camera found. Please connect a camera.");
      } else {
        setCameraError("Camera unavailable. Check your device settings.");
      }
    }
  };

  const testMicrophone = async () => {
    setMicStatus("testing");
    setMicError(null);
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      // Set up audio analysis for level meter
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      const source = audioContextRef.current.createMediaStreamSource(stream);
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 256;
      source.connect(analyserRef.current);
      
      // Keep audio stream
      if (streamRef.current) {
        stream.getAudioTracks().forEach(track => {
          streamRef.current?.addTrack(track);
        });
      } else {
        streamRef.current = stream;
      }
      
      // Start audio level monitoring
      const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
      
      const updateLevel = () => {
        if (analyserRef.current) {
          analyserRef.current.getByteFrequencyData(dataArray);
          const average = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
          setAudioLevel(Math.min(100, (average / 128) * 100));
        }
        animationFrameRef.current = requestAnimationFrame(updateLevel);
      };
      
      updateLevel();
      setMicStatus("success");
    } catch (error: any) {
      console.error("Microphone test failed:", error);
      setMicStatus("error");
      
      if (error.name === "NotAllowedError") {
        setMicError("Microphone access denied. Please allow microphone permissions.");
      } else if (error.name === "NotFoundError") {
        setMicError("No microphone found. Please connect a microphone.");
      } else {
        setMicError("Microphone unavailable. Check your device settings.");
      }
    }
  };

  const runTests = async () => {
    setIsTesting(true);
    stopAllStreams();
    
    // Reset states
    setCameraStatus("idle");
    setMicStatus("idle");
    setAudioLevel(0);
    setCameraError(null);
    setMicError(null);
    
    // Run tests
    if (callType === "video") {
      await testCamera();
    }
    await testMicrophone();
    
    setIsTesting(false);
  };

  useEffect(() => {
    if (isOpen) {
      // Auto-run tests when modal opens
      const timer = setTimeout(() => {
        runTests();
      }, 500);
      return () => clearTimeout(timer);
    } else {
      stopAllStreams();
    }
  }, [isOpen, callType]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAllStreams();
    };
  }, []);

  const handleProceed = () => {
    stopAllStreams();
    onProceed();
  };

  const handleClose = () => {
    stopAllStreams();
    onClose();
  };

  const allTestsPassed = 
    (callType === "audio" || cameraStatus === "success") && 
    micStatus === "success";

  const getStatusIcon = (status: DeviceStatus) => {
    switch (status) {
      case "testing":
        return <RefreshCw className="w-5 h-5 animate-spin text-primary" />;
      case "success":
        return <Check className="w-5 h-5 text-success" />;
      case "error":
        return <X className="w-5 h-5 text-destructive" />;
      default:
        return null;
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="w-5 h-5" />
            Device Test
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Testing your devices before calling <span className="font-medium text-foreground">{contactName}</span>
          </p>

          {/* Camera Test (only for video calls) */}
          {callType === "video" && (
            <Card className="p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  {cameraStatus === "success" ? (
                    <Video className="w-5 h-5 text-success" />
                  ) : cameraStatus === "error" ? (
                    <VideoOff className="w-5 h-5 text-destructive" />
                  ) : (
                    <Video className="w-5 h-5 text-muted-foreground" />
                  )}
                  <span className="font-medium">Camera</span>
                </div>
                {getStatusIcon(cameraStatus)}
              </div>
              
              {/* Video Preview */}
              <div className="relative aspect-video bg-muted rounded-lg overflow-hidden mb-2">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={cn(
                    "w-full h-full object-cover",
                    cameraStatus !== "success" && "hidden"
                  )}
                />
                {cameraStatus === "testing" && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <RefreshCw className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                )}
                {cameraStatus === "error" && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <VideoOff className="w-8 h-8 text-muted-foreground" />
                  </div>
                )}
                {cameraStatus === "idle" && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Video className="w-8 h-8 text-muted-foreground opacity-50" />
                  </div>
                )}
              </div>
              
              {cameraError && (
                <p className="text-xs text-destructive">{cameraError}</p>
              )}
            </Card>
          )}

          {/* Microphone Test */}
          <Card className="p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                {micStatus === "success" ? (
                  <Mic className="w-5 h-5 text-success" />
                ) : micStatus === "error" ? (
                  <MicOff className="w-5 h-5 text-destructive" />
                ) : (
                  <Mic className="w-5 h-5 text-muted-foreground" />
                )}
                <span className="font-medium">Microphone</span>
              </div>
              {getStatusIcon(micStatus)}
            </div>
            
            {/* Audio Level Meter */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-muted-foreground" />
                <Progress value={audioLevel} className="flex-1 h-2" />
              </div>
              {micStatus === "success" && (
                <p className="text-xs text-muted-foreground">
                  Speak to test your microphone
                </p>
              )}
            </div>
            
            {micError && (
              <p className="text-xs text-destructive mt-2">{micError}</p>
            )}
          </Card>

          {/* Status Summary */}
          {!isTesting && (cameraStatus !== "idle" || micStatus !== "idle") && (
            <div className={cn(
              "p-3 rounded-lg text-sm",
              allTestsPassed 
                ? "bg-success/10 text-success" 
                : "bg-destructive/10 text-destructive"
            )}>
              {allTestsPassed ? (
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4" />
                  <span>All devices ready!</span>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <X className="w-4 h-4" />
                  <span>Some devices need attention</span>
                </div>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={runTests}
              disabled={isTesting}
            >
              <RefreshCw className={cn("w-4 h-4 mr-2", isTesting && "animate-spin")} />
              {isTesting ? "Testing..." : "Retest"}
            </Button>
            <Button
              className="flex-1"
              onClick={handleProceed}
              disabled={isTesting}
            >
              <Phone className="w-4 h-4 mr-2" />
              {allTestsPassed ? "Start Call" : "Call Anyway"}
            </Button>
          </div>
          
          <p className="text-xs text-center text-muted-foreground">
            You can still join the call even if devices fail the test
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default DeviceTestModal;
