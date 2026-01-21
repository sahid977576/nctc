import { useState } from "react";
import { BackgroundMode } from "@/hooks/useVirtualBackground";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { 
  Popover, 
  PopoverContent, 
  PopoverTrigger 
} from "@/components/ui/popover";
import { 
  Sparkles, 
  Image as ImageIcon, 
  X, 
  Loader2,
  Check
} from "lucide-react";
import { cn } from "@/lib/utils";

// Preset background images
const PRESET_BACKGROUNDS = [
  { id: "office", url: "https://images.unsplash.com/photo-1497366216548-37526070297c?w=800&q=80", label: "Office" },
  { id: "nature", url: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&q=80", label: "Nature" },
  { id: "abstract", url: "https://images.unsplash.com/photo-1557683316-973673baf926?w=800&q=80", label: "Abstract" },
  { id: "library", url: "https://images.unsplash.com/photo-1521587760476-6c12a4b040da?w=800&q=80", label: "Library" },
];

interface VirtualBackgroundSettingsProps {
  currentMode: BackgroundMode;
  currentBlurAmount: number;
  currentBackgroundImage: string | null;
  isProcessing: boolean;
  onModeChange: (mode: BackgroundMode) => void;
  onBlurAmountChange: (amount: number) => void;
  onBackgroundImageChange: (url: string) => void;
}

const VirtualBackgroundSettings = ({
  currentMode,
  currentBlurAmount,
  currentBackgroundImage,
  isProcessing,
  onModeChange,
  onBlurAmountChange,
  onBackgroundImageChange,
}: VirtualBackgroundSettingsProps) => {
  const [isOpen, setIsOpen] = useState(false);

  const handleModeChange = (mode: BackgroundMode) => {
    onModeChange(mode);
    if (mode === "image" && !currentBackgroundImage && PRESET_BACKGROUNDS.length > 0) {
      onBackgroundImageChange(PRESET_BACKGROUNDS[0].url);
    }
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant={currentMode !== "none" ? "default" : "outline"}
          size="icon"
          className={cn(
            "relative",
            currentMode !== "none" && "bg-primary text-primary-foreground"
          )}
        >
          {isProcessing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          {currentMode !== "none" && (
            <span className="absolute -top-1 -right-1 w-2 h-2 bg-accent rounded-full" />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80" align="end" side="top">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-medium text-foreground">Virtual Background</h4>
            {currentMode !== "none" && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleModeChange("none")}
              >
                <X className="h-4 w-4 mr-1" />
                Remove
              </Button>
            )}
          </div>

          {/* Mode selection */}
          <div className="grid grid-cols-3 gap-2">
            <Button
              variant={currentMode === "none" ? "default" : "outline"}
              size="sm"
              onClick={() => handleModeChange("none")}
              className="flex flex-col h-auto py-3"
            >
              <X className="h-5 w-5 mb-1" />
              <span className="text-xs">None</span>
            </Button>
            <Button
              variant={currentMode === "blur" ? "default" : "outline"}
              size="sm"
              onClick={() => handleModeChange("blur")}
              className="flex flex-col h-auto py-3"
            >
              <Sparkles className="h-5 w-5 mb-1" />
              <span className="text-xs">Blur</span>
            </Button>
            <Button
              variant={currentMode === "image" ? "default" : "outline"}
              size="sm"
              onClick={() => handleModeChange("image")}
              className="flex flex-col h-auto py-3"
            >
              <ImageIcon className="h-5 w-5 mb-1" />
              <span className="text-xs">Image</span>
            </Button>
          </div>

          {/* Blur intensity slider */}
          {currentMode === "blur" && (
            <div className="space-y-2">
              <Label className="text-sm text-muted-foreground">
                Blur Intensity: {currentBlurAmount}px
              </Label>
              <Slider
                value={[currentBlurAmount]}
                onValueChange={([value]) => onBlurAmountChange(value)}
                min={5}
                max={25}
                step={1}
                className="w-full"
              />
            </div>
          )}

          {/* Background image selection */}
          {currentMode === "image" && (
            <div className="space-y-2">
              <Label className="text-sm text-muted-foreground">
                Choose Background
              </Label>
              <div className="grid grid-cols-4 gap-2">
                {PRESET_BACKGROUNDS.map((bg) => (
                  <button
                    key={bg.id}
                    onClick={() => onBackgroundImageChange(bg.url)}
                    className={cn(
                      "relative aspect-video rounded-md overflow-hidden border-2 transition-all",
                      currentBackgroundImage === bg.url
                        ? "border-primary ring-2 ring-primary/30"
                        : "border-transparent hover:border-muted-foreground/50"
                    )}
                  >
                    <img
                      src={bg.url}
                      alt={bg.label}
                      className="w-full h-full object-cover"
                    />
                    {currentBackgroundImage === bg.url && (
                      <div className="absolute inset-0 bg-primary/20 flex items-center justify-center">
                        <Check className="h-4 w-4 text-primary-foreground" />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            Virtual backgrounds work best with good lighting and a solid-colored background.
          </p>
        </div>
      </PopoverContent>
    </Popover>
  );
};

export default VirtualBackgroundSettings;
