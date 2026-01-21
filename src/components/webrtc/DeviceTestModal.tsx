import { useState, useRef, useEffect, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Mic, MicOff, Video, VideoOff, Volume2, Check, X, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

interface DeviceTestModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

interface DeviceInfo {
  deviceId: string;
  label: string;
}

const DeviceTestModal = ({ isOpen, onClose, onConfirm }: DeviceTestModalProps) => {
  const [audioInputs, setAudioInputs] = useState<DeviceInfo[]>([]);
  const [videoInputs, setVideoInputs] = useState<DeviceInfo[]>([]);
  const [audioOutputs, setAudioOutputs] = useState<DeviceInfo[]>([]);
  
  const [selectedAudioInput, setSelectedAudioInput] = useState<string>("");
  const [selectedVideoInput, setSelectedVideoInput] = useState<string>("");
  const [selectedAudioOutput, setSelectedAudioOutput] = useState<string>("");
  
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationRef = useRef<number | null>(null);

  // Enumerate devices
  const enumerateDevices = useCallback(async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      
      const audioIn = devices
        .filter((d) => d.kind === "audioinput")
        .map((d) => ({ deviceId: d.deviceId, label: d.label || `Microphone ${d.deviceId.slice(0, 4)}` }));
      
      const videoIn = devices
        .filter((d) => d.kind === "videoinput")
        .map((d) => ({ deviceId: d.deviceId, label: d.label || `Camera ${d.deviceId.slice(0, 4)}` }));
      
      const audioOut = devices
        .filter((d) => d.kind === "audiooutput")
        .map((d) => ({ deviceId: d.deviceId, label: d.label || `Speaker ${d.deviceId.slice(0, 4)}` }));
      
      setAudioInputs(audioIn);
      setVideoInputs(videoIn);
      setAudioOutputs(audioOut);
      
      // Set defaults
      if (audioIn.length && !selectedAudioInput) setSelectedAudioInput(audioIn[0].deviceId);
      if (videoIn.length && !selectedVideoInput) setSelectedVideoInput(videoIn[0].deviceId);
      if (audioOut.length && !selectedAudioOutput) setSelectedAudioOutput(audioOut[0].deviceId);
    } catch (err) {
      console.error("Error enumerating devices:", err);
    }
  }, [selectedAudioInput, selectedVideoInput, selectedAudioOutput]);

  // Request media permissions and start preview
  const startPreview = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    
    // Stop existing stream
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
    
    try {
      const constraints: MediaStreamConstraints = {
        audio: selectedAudioInput ? { deviceId: { exact: selectedAudioInput } } : true,
        video: selectedVideoInput ? { deviceId: { exact: selectedVideoInput } } : true,
      };
      
      const mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
      setStream(mediaStream);
      setHasPermission(true);
      
      // Set video preview
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
      
      // Set up audio level meter
      audioContextRef.current = new AudioContext();
      const source = audioContextRef.current.createMediaStreamSource(mediaStream);
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 256;
      source.connect(analyserRef.current);
      
      // Update audio level
      const updateLevel = () => {
        if (analyserRef.current) {
          const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
          analyserRef.current.getByteFrequencyData(dataArray);
          const average = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
          setAudioLevel(Math.min(100, average * 1.5));
        }
        animationRef.current = requestAnimationFrame(updateLevel);
      };
      updateLevel();
      
      // Re-enumerate to get labels
      await enumerateDevices();
    } catch (err: any) {
      console.error("Error starting preview:", err);
      setHasPermission(false);
      setError(err.name === "NotAllowedError" 
        ? "Camera and microphone access was denied. Please allow access in your browser settings."
        : "Could not access your devices. Please check if they are connected.");
    } finally {
      setIsLoading(false);
    }
  }, [selectedAudioInput, selectedVideoInput, stream, enumerateDevices]);

  // Initialize on open
  useEffect(() => {
    if (isOpen) {
      enumerateDevices().then(() => startPreview());
    }
    
    return () => {
      // Cleanup
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isOpen]);

  // Restart preview when device selection changes
  useEffect(() => {
    if (isOpen && hasPermission && (selectedAudioInput || selectedVideoInput)) {
      startPreview();
    }
  }, [selectedAudioInput, selectedVideoInput]);

  const handleConfirm = () => {
    // Cleanup
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
    }
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
    }
    onConfirm();
  };

  const handleClose = () => {
    // Cleanup
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
    }
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
    }
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Test Your Devices</DialogTitle>
          <DialogDescription>
            Make sure your camera and microphone are working before joining.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Video Preview */}
          <div className="relative aspect-video bg-muted rounded-lg overflow-hidden">
            {isLoading ? (
              <div className="absolute inset-0 flex items-center justify-center">
                <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : hasPermission ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center">
                <VideoOff className="h-12 w-12 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">{error}</p>
                <Button variant="outline" size="sm" onClick={startPreview}>
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Retry
                </Button>
              </div>
            )}
            
            {/* Status badges */}
            {hasPermission && (
              <div className="absolute top-2 right-2 flex gap-2">
                <Badge variant="secondary" className="bg-background/80">
                  <Check className="h-3 w-3 mr-1 text-primary" />
                  Camera
                </Badge>
                <Badge variant="secondary" className="bg-background/80">
                  <Check className="h-3 w-3 mr-1 text-primary" />
                  Mic
                </Badge>
              </div>
            )}
          </div>

          {/* Audio Level */}
          {hasPermission && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Mic className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">Microphone Level</span>
              </div>
              <Progress value={audioLevel} className="h-2" />
              <p className="text-xs text-muted-foreground">
                Speak to test your microphone. The bar should move when you talk.
              </p>
            </div>
          )}

          {/* Device Selection */}
          {hasPermission && (
            <div className="grid gap-4">
              {/* Microphone */}
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Mic className="h-4 w-4" />
                  Microphone
                </Label>
                <Select value={selectedAudioInput} onValueChange={setSelectedAudioInput}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select microphone" />
                  </SelectTrigger>
                  <SelectContent>
                    {audioInputs.map((device) => (
                      <SelectItem key={device.deviceId} value={device.deviceId}>
                        {device.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Camera */}
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Video className="h-4 w-4" />
                  Camera
                </Label>
                <Select value={selectedVideoInput} onValueChange={setSelectedVideoInput}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select camera" />
                  </SelectTrigger>
                  <SelectContent>
                    {videoInputs.map((device) => (
                      <SelectItem key={device.deviceId} value={device.deviceId}>
                        {device.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Speaker */}
              {audioOutputs.length > 0 && (
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Volume2 className="h-4 w-4" />
                    Speaker
                  </Label>
                  <Select value={selectedAudioOutput} onValueChange={setSelectedAudioOutput}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select speaker" />
                    </SelectTrigger>
                    <SelectContent>
                      {audioOutputs.map((device) => (
                        <SelectItem key={device.deviceId} value={device.deviceId}>
                          {device.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button onClick={handleConfirm} disabled={!hasPermission}>
            {hasPermission ? "Join Now" : "Waiting for permission..."}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default DeviceTestModal;
