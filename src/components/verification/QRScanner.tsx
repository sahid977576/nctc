import { useState, useEffect, useRef } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScanLine, Camera, X, Upload, Image } from "lucide-react";
import { Input } from "@/components/ui/input";

interface QRScannerProps {
  onScanSuccess: (decodedText: string) => void;
  buttonVariant?: "default" | "outline" | "secondary";
  buttonClassName?: string;
}

const QRScanner = ({ onScanSuccess, buttonVariant = "outline", buttonClassName = "" }: QRScannerProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>("camera");
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const containerRef = useRef<string>("qr-reader-" + Math.random().toString(36).substr(2, 9));
  const fileInputRef = useRef<HTMLInputElement>(null);

  const extractValueFromQR = (decodedText: string): string => {
    let extractedValue = decodedText;
    
    try {
      const url = new URL(decodedText);
      const cert = url.searchParams.get("cert");
      const marksheet = url.searchParams.get("marksheet");
      const roll = url.searchParams.get("roll");
      
      if (cert) extractedValue = cert;
      else if (marksheet) extractedValue = marksheet;
      else if (roll) extractedValue = roll;
    } catch {
      // Not a URL, use the raw value
    }

    return extractedValue;
  };

  const startScanner = async () => {
    setError(null);
    setIsScanning(true);

    try {
      const html5QrCode = new Html5Qrcode(containerRef.current);
      scannerRef.current = html5QrCode;

      await html5QrCode.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
        },
        (decodedText) => {
          const extractedValue = extractValueFromQR(decodedText);
          stopScanner();
          onScanSuccess(extractedValue);
          setIsOpen(false);
        },
        () => {
          // Ignore QR code not found errors during scanning
        }
      );
    } catch (err: any) {
      console.error("Scanner error:", err);
      setError(err.message || "Failed to start camera. Please ensure camera permissions are granted.");
      setIsScanning(false);
    }
  };

  const stopScanner = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch (err) {
        console.error("Error stopping scanner:", err);
      }
      scannerRef.current = null;
    }
    setIsScanning(false);
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError(null);
    setIsProcessingFile(true);

    try {
      const html5QrCode = new Html5Qrcode("qr-file-reader");
      
      const result = await html5QrCode.scanFile(file, true);
      const extractedValue = extractValueFromQR(result);
      
      html5QrCode.clear();
      onScanSuccess(extractedValue);
      setIsOpen(false);
    } catch (err: any) {
      console.error("File scan error:", err);
      setError("Could not detect QR code in the image. Please try a clearer image.");
    } finally {
      setIsProcessingFile(false);
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  useEffect(() => {
    if (isOpen && activeTab === "camera") {
      const timer = setTimeout(() => {
        startScanner();
      }, 100);
      return () => clearTimeout(timer);
    } else {
      stopScanner();
    }
  }, [isOpen, activeTab]);

  useEffect(() => {
    return () => {
      stopScanner();
    };
  }, []);

  const handleTabChange = (value: string) => {
    setActiveTab(value);
    setError(null);
    if (value !== "camera") {
      stopScanner();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant={buttonVariant} className={`gap-2 ${buttonClassName}`}>
          <ScanLine className="w-4 h-4" />
          Scan QR
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md bg-background">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera className="w-5 h-5" />
            Scan QR Code
          </DialogTitle>
          <DialogDescription>
            Use your camera or upload an image containing a QR code
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="camera" className="gap-2">
              <Camera className="w-4 h-4" />
              Camera
            </TabsTrigger>
            <TabsTrigger value="upload" className="gap-2">
              <Upload className="w-4 h-4" />
              Upload
            </TabsTrigger>
          </TabsList>

          <TabsContent value="camera" className="mt-4">
            <div className="relative">
              <div 
                id={containerRef.current} 
                className="w-full aspect-square rounded-lg overflow-hidden bg-muted"
              />

              {isScanning && (
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                  <div className="w-64 h-64 border-2 border-primary rounded-lg relative">
                    <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-primary rounded-tl-lg" />
                    <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-primary rounded-tr-lg" />
                    <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-primary rounded-bl-lg" />
                    <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-primary rounded-br-lg" />
                    
                    <div className="absolute left-2 right-2 h-0.5 bg-primary animate-pulse" 
                      style={{ 
                        animation: "scan 2s ease-in-out infinite",
                        top: "50%"
                      }} 
                    />
                  </div>
                </div>
              )}

              {error && activeTab === "camera" && (
                <div className="absolute inset-0 flex items-center justify-center bg-background/90 rounded-lg">
                  <div className="text-center p-4">
                    <X className="w-12 h-12 text-destructive mx-auto mb-3" />
                    <p className="text-sm text-destructive font-medium mb-3">{error}</p>
                    <Button size="sm" onClick={startScanner}>
                      Try Again
                    </Button>
                  </div>
                </div>
              )}
            </div>
            <p className="text-center text-sm text-muted-foreground mt-3">
              Make sure the QR code is well-lit and clearly visible
            </p>
          </TabsContent>

          <TabsContent value="upload" className="mt-4">
            <div className="space-y-4">
              {/* Hidden file input for scanning */}
              <div id="qr-file-reader" className="hidden" />
              
              {/* Upload area */}
              <div 
                className="border-2 border-dashed border-muted-foreground/30 rounded-lg p-8 text-center hover:border-primary/50 transition-colors cursor-pointer"
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                
                {isProcessingFile ? (
                  <div className="flex flex-col items-center gap-3">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" />
                    <p className="text-sm text-muted-foreground">Processing image...</p>
                  </div>
                ) : (
                  <>
                    <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted flex items-center justify-center">
                      <Image className="w-8 h-8 text-muted-foreground" />
                    </div>
                    <p className="font-medium mb-1">Click to upload QR code image</p>
                    <p className="text-sm text-muted-foreground">
                      JPG, PNG, or other image formats
                    </p>
                  </>
                )}
              </div>

              {error && activeTab === "upload" && (
                <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/30">
                  <div className="flex items-start gap-3">
                    <X className="w-5 h-5 text-destructive mt-0.5" />
                    <div>
                      <p className="text-sm font-medium text-destructive">{error}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Make sure the image contains a clear, readable QR code
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <p className="text-center text-sm text-muted-foreground">
                Upload an image of a QR code from your device
              </p>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};

export default QRScanner;
