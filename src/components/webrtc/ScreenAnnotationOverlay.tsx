import { useRef, useState, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Pencil,
  Eraser,
  Square,
  Circle,
  Minus,
  ArrowRight,
  Trash2,
  Undo2,
  Palette,
  MousePointer2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Point {
  x: number;
  y: number;
}

export interface AnnotationAction {
  type: "pencil" | "eraser" | "line" | "rectangle" | "circle" | "arrow";
  points: Point[];
  color: string;
  size: number;
  sender?: string;
}

interface ScreenAnnotationOverlayProps {
  isEnabled: boolean;
  onToggle: () => void;
  onAnnotationAction?: (action: AnnotationAction) => void;
  remoteAnnotations?: AnnotationAction[];
  isHost?: boolean;
}

const COLORS = [
  "#EF4444", // Red
  "#F97316", // Orange
  "#EAB308", // Yellow
  "#22C55E", // Green
  "#3B82F6", // Blue
  "#8B5CF6", // Purple
  "#EC4899", // Pink
  "#FFFFFF", // White
];

const ScreenAnnotationOverlay = ({
  isEnabled,
  onToggle,
  onAnnotationAction,
  remoteAnnotations = [],
  isHost = false,
}: ScreenAnnotationOverlayProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [tool, setTool] = useState<"pointer" | "pencil" | "eraser" | "line" | "rectangle" | "circle" | "arrow">("pencil");
  const [color, setColor] = useState("#EF4444");
  const [brushSize, setBrushSize] = useState(4);
  const [history, setHistory] = useState<AnnotationAction[]>([]);
  const [currentPoints, setCurrentPoints] = useState<Point[]>([]);
  const [startPoint, setStartPoint] = useState<Point | null>(null);

  // Resize canvas to match container
  useEffect(() => {
    const resizeCanvas = () => {
      if (canvasRef.current && containerRef.current) {
        const { width, height } = containerRef.current.getBoundingClientRect();
        canvasRef.current.width = width;
        canvasRef.current.height = height;
        redrawCanvas();
      }
    };

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
    return () => window.removeEventListener("resize", resizeCanvas);
  }, []);

  // Redraw canvas from history
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Clear canvas (transparent)
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw all actions
    [...history, ...remoteAnnotations].forEach((action) => {
      drawAction(ctx, action);
    });
  }, [history, remoteAnnotations]);

  // Draw a single action
  const drawAction = (ctx: CanvasRenderingContext2D, action: AnnotationAction) => {
    ctx.strokeStyle = action.type === "eraser" ? "rgba(0,0,0,0)" : action.color;
    ctx.lineWidth = action.size;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (action.type === "eraser") {
      ctx.globalCompositeOperation = "destination-out";
    } else {
      ctx.globalCompositeOperation = "source-over";
    }

    switch (action.type) {
      case "pencil":
      case "eraser":
        if (action.points.length < 2) return;
        ctx.beginPath();
        ctx.moveTo(action.points[0].x, action.points[0].y);
        for (let i = 1; i < action.points.length; i++) {
          ctx.lineTo(action.points[i].x, action.points[i].y);
        }
        ctx.stroke();
        break;

      case "line":
        if (action.points.length < 2) return;
        ctx.beginPath();
        ctx.moveTo(action.points[0].x, action.points[0].y);
        ctx.lineTo(action.points[1].x, action.points[1].y);
        ctx.stroke();
        break;

      case "arrow":
        if (action.points.length < 2) return;
        const [start, end] = action.points;
        const headLen = 15;
        const dx = end.x - start.x;
        const dy = end.y - start.y;
        const angle = Math.atan2(dy, dx);

        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();

        // Arrowhead
        ctx.beginPath();
        ctx.moveTo(end.x, end.y);
        ctx.lineTo(
          end.x - headLen * Math.cos(angle - Math.PI / 6),
          end.y - headLen * Math.sin(angle - Math.PI / 6)
        );
        ctx.moveTo(end.x, end.y);
        ctx.lineTo(
          end.x - headLen * Math.cos(angle + Math.PI / 6),
          end.y - headLen * Math.sin(angle + Math.PI / 6)
        );
        ctx.stroke();
        break;

      case "rectangle":
        if (action.points.length < 2) return;
        const [rectStart, rectEnd] = action.points;
        ctx.strokeRect(
          rectStart.x,
          rectStart.y,
          rectEnd.x - rectStart.x,
          rectEnd.y - rectStart.y
        );
        break;

      case "circle":
        if (action.points.length < 2) return;
        const [center, edge] = action.points;
        const radius = Math.sqrt(
          Math.pow(edge.x - center.x, 2) + Math.pow(edge.y - center.y, 2)
        );
        ctx.beginPath();
        ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        break;
    }

    ctx.globalCompositeOperation = "source-over";
  };

  // Redraw when history or remote annotations change
  useEffect(() => {
    redrawCanvas();
  }, [history, remoteAnnotations, redrawCanvas]);

  // Get point from event
  const getPoint = (e: React.MouseEvent | React.TouchEvent): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();

    if ("touches" in e) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top,
      };
    }

    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  // Start drawing
  const handleStart = (e: React.MouseEvent | React.TouchEvent) => {
    if (tool === "pointer") return;

    const point = getPoint(e);
    setIsDrawing(true);
    setStartPoint(point);
    setCurrentPoints([point]);
  };

  // Continue drawing
  const handleMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || tool === "pointer") return;

    const point = getPoint(e);
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (tool === "pencil" || tool === "eraser") {
      if (tool === "eraser") {
        ctx.globalCompositeOperation = "destination-out";
      } else {
        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = color;
      }
      ctx.lineWidth = brushSize;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      const lastPoint = currentPoints[currentPoints.length - 1];
      ctx.beginPath();
      ctx.moveTo(lastPoint.x, lastPoint.y);
      ctx.lineTo(point.x, point.y);
      ctx.stroke();
      ctx.globalCompositeOperation = "source-over";

      setCurrentPoints((prev) => [...prev, point]);
    } else {
      // Preview shape
      redrawCanvas();

      ctx.strokeStyle = color;
      ctx.lineWidth = brushSize;
      ctx.lineCap = "round";

      if (startPoint) {
        const previewAction: AnnotationAction = {
          type: tool as AnnotationAction["type"],
          points: [startPoint, point],
          color,
          size: brushSize,
        };
        drawAction(ctx, previewAction);
      }
    }
  };

  // End drawing
  const handleEnd = () => {
    if (!isDrawing || tool === "pointer") return;

    setIsDrawing(false);

    let action: AnnotationAction;

    if (tool === "pencil" || tool === "eraser") {
      action = {
        type: tool,
        points: currentPoints,
        color,
        size: brushSize,
      };
    } else if (startPoint && currentPoints.length > 0) {
      action = {
        type: tool as AnnotationAction["type"],
        points: [startPoint, currentPoints[currentPoints.length - 1] || startPoint],
        color,
        size: brushSize,
      };
    } else {
      return;
    }

    setHistory((prev) => [...prev, action]);
    onAnnotationAction?.(action);
    setCurrentPoints([]);
    setStartPoint(null);
  };

  // Undo last action
  const handleUndo = () => {
    setHistory((prev) => prev.slice(0, -1));
  };

  // Clear all annotations
  const handleClear = () => {
    setHistory([]);
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  if (!isEnabled) return null;

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 z-20"
    >
      {/* Canvas overlay */}
      <canvas
        ref={canvasRef}
        className={cn(
          "absolute inset-0 w-full h-full",
          tool === "pointer" ? "pointer-events-none" : "cursor-crosshair"
        )}
        onMouseDown={handleStart}
        onMouseMove={handleMove}
        onMouseUp={handleEnd}
        onMouseLeave={handleEnd}
        onTouchStart={handleStart}
        onTouchMove={handleMove}
        onTouchEnd={handleEnd}
      />

      {/* Floating toolbar */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 flex items-center gap-1 p-2 bg-background/95 backdrop-blur rounded-lg shadow-lg border animate-fade-in">
        {/* Close button */}
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={onToggle}
        >
          <X className="h-4 w-4" />
        </Button>

        <div className="w-px h-6 bg-border mx-1" />

        {/* Pointer tool */}
        <Button
          variant={tool === "pointer" ? "default" : "ghost"}
          size="icon"
          className="h-8 w-8"
          onClick={() => setTool("pointer")}
        >
          <MousePointer2 className="h-4 w-4" />
        </Button>

        {/* Drawing tools */}
        <Button
          variant={tool === "pencil" ? "default" : "ghost"}
          size="icon"
          className="h-8 w-8"
          onClick={() => setTool("pencil")}
        >
          <Pencil className="h-4 w-4" />
        </Button>
        <Button
          variant={tool === "eraser" ? "default" : "ghost"}
          size="icon"
          className="h-8 w-8"
          onClick={() => setTool("eraser")}
        >
          <Eraser className="h-4 w-4" />
        </Button>
        <Button
          variant={tool === "line" ? "default" : "ghost"}
          size="icon"
          className="h-8 w-8"
          onClick={() => setTool("line")}
        >
          <Minus className="h-4 w-4" />
        </Button>
        <Button
          variant={tool === "arrow" ? "default" : "ghost"}
          size="icon"
          className="h-8 w-8"
          onClick={() => setTool("arrow")}
        >
          <ArrowRight className="h-4 w-4" />
        </Button>
        <Button
          variant={tool === "rectangle" ? "default" : "ghost"}
          size="icon"
          className="h-8 w-8"
          onClick={() => setTool("rectangle")}
        >
          <Square className="h-4 w-4" />
        </Button>
        <Button
          variant={tool === "circle" ? "default" : "ghost"}
          size="icon"
          className="h-8 w-8"
          onClick={() => setTool("circle")}
        >
          <Circle className="h-4 w-4" />
        </Button>

        <div className="w-px h-6 bg-border mx-1" />

        {/* Color picker */}
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8 relative">
              <Palette className="h-4 w-4" />
              <div
                className="absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full border border-background"
                style={{ backgroundColor: color }}
              />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-2">
            <div className="flex gap-1 flex-wrap max-w-[160px]">
              {COLORS.map((c) => (
                <button
                  key={c}
                  className={cn(
                    "w-6 h-6 rounded-full border-2 transition-transform hover:scale-110",
                    color === c ? "border-primary ring-2 ring-primary/50" : "border-muted"
                  )}
                  style={{ backgroundColor: c }}
                  onClick={() => setColor(c)}
                />
              ))}
            </div>
          </PopoverContent>
        </Popover>

        {/* Brush size */}
        <div className="flex items-center gap-2 px-2">
          <span className="text-xs text-muted-foreground w-4">{brushSize}</span>
          <Slider
            value={[brushSize]}
            onValueChange={([value]) => setBrushSize(value)}
            min={2}
            max={16}
            step={1}
            className="w-16"
          />
        </div>

        <div className="w-px h-6 bg-border mx-1" />

        {/* Actions */}
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleUndo}>
          <Undo2 className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleClear}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
};

export default ScreenAnnotationOverlay;