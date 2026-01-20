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
import { ScanLine, Camera, X } from "lucide-react";

interface QRScannerProps {
  onScanSuccess: (decodedText: string) => void;
  buttonVariant?: "default" | "outline" | "secondary";
  buttonClassName?: string;
}

const QRScanner = ({ onScanSuccess, buttonVariant = "outline", buttonClassName = "" }: QRScannerProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const containerRef = useRef<string>("qr-reader-" + Math.random().toString(36).substr(2, 9));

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
          // Extract the relevant parameter from URL
          let extractedValue = decodedText;
          
          try {
            const url = new URL(decodedText);
            // Check for different URL parameters
            const cert = url.searchParams.get("cert");
            const marksheet = url.searchParams.get("marksheet");
            const roll = url.searchParams.get("roll");
            
            if (cert) extractedValue = cert;
            else if (marksheet) extractedValue = marksheet;
            else if (roll) extractedValue = roll;
          } catch {
            // Not a URL, use the raw value
          }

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

  useEffect(() => {
    if (isOpen) {
      // Small delay to ensure dialog is rendered
      const timer = setTimeout(() => {
        startScanner();
      }, 100);
      return () => clearTimeout(timer);
    } else {
      stopScanner();
    }
  }, [isOpen]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopScanner();
    };
  }, []);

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
            Position the QR code within the frame to scan
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          {/* Scanner Container */}
          <div 
            id={containerRef.current} 
            className="w-full aspect-square rounded-lg overflow-hidden bg-muted"
          />

          {/* Scanning indicator overlay */}
          {isScanning && (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div className="w-64 h-64 border-2 border-primary rounded-lg relative">
                <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-primary rounded-tl-lg" />
                <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-primary rounded-tr-lg" />
                <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-primary rounded-bl-lg" />
                <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-primary rounded-br-lg" />
                
                {/* Animated scan line */}
                <div className="absolute left-2 right-2 h-0.5 bg-primary animate-pulse" 
                  style={{ 
                    animation: "scan 2s ease-in-out infinite",
                    top: "50%"
                  }} 
                />
              </div>
            </div>
          )}

          {/* Error message */}
          {error && (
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

        <div className="text-center text-sm text-muted-foreground">
          <p>Make sure the QR code is well-lit and clearly visible</p>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default QRScanner;
