import { useRef, useState, useEffect, useCallback } from "react";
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
  Trash2,
  Download,
  Undo2,
  Palette,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Point {
  x: number;
  y: number;
}

interface DrawAction {
  type: "pencil" | "eraser" | "line" | "rectangle" | "circle";
  points: Point[];
  color: string;
  size: number;
}

interface WhiteboardProps {
  onDrawAction?: (action: DrawAction) => void;
  remoteActions?: DrawAction[];
  isReadOnly?: boolean;
}

const COLORS = [
  "#000000", // Black
  "#EF4444", // Red
  "#F97316", // Orange
  "#EAB308", // Yellow
  "#22C55E", // Green
  "#3B82F6", // Blue
  "#8B5CF6", // Purple
  "#EC4899", // Pink
  "#FFFFFF", // White
];

const Whiteboard = ({ onDrawAction, remoteActions, isReadOnly = false }: WhiteboardProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [tool, setTool] = useState<"pencil" | "eraser" | "line" | "rectangle" | "circle">("pencil");
  const [color, setColor] = useState("#000000");
  const [brushSize, setBrushSize] = useState(3);
  const [history, setHistory] = useState<DrawAction[]>([]);
  const [currentPoints, setCurrentPoints] = useState<Point[]>([]);
  const [startPoint, setStartPoint] = useState<Point | null>(null);

  // Resize canvas to fill container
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

    // Clear canvas
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Redraw all actions
    [...history, ...(remoteActions || [])].forEach((action) => {
      drawAction(ctx, action);
    });
  }, [history, remoteActions]);

  // Draw a single action
  const drawAction = (ctx: CanvasRenderingContext2D, action: DrawAction) => {
    ctx.strokeStyle = action.type === "eraser" ? "#FFFFFF" : action.color;
    ctx.lineWidth = action.size;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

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
      
      case "rectangle":
        if (action.points.length < 2) return;
        const [start, end] = action.points;
        ctx.strokeRect(start.x, start.y, end.x - start.x, end.y - start.y);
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
  };

  // Redraw when history or remote actions change
  useEffect(() => {
    redrawCanvas();
  }, [history, remoteActions, redrawCanvas]);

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
    if (isReadOnly) return;
    
    const point = getPoint(e);
    setIsDrawing(true);
    setStartPoint(point);
    setCurrentPoints([point]);
  };

  // Continue drawing
  const handleMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || isReadOnly) return;

    const point = getPoint(e);
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (tool === "pencil" || tool === "eraser") {
      // Draw directly for smooth experience
      ctx.strokeStyle = tool === "eraser" ? "#FFFFFF" : color;
      ctx.lineWidth = brushSize;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      
      const lastPoint = currentPoints[currentPoints.length - 1];
      ctx.beginPath();
      ctx.moveTo(lastPoint.x, lastPoint.y);
      ctx.lineTo(point.x, point.y);
      ctx.stroke();
      
      setCurrentPoints((prev) => [...prev, point]);
    } else {
      // Preview shape
      redrawCanvas();
      
      ctx.strokeStyle = color;
      ctx.lineWidth = brushSize;
      ctx.lineCap = "round";
      
      if (startPoint) {
        const previewAction: DrawAction = {
          type: tool,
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
    if (!isDrawing || isReadOnly) return;
    
    setIsDrawing(false);
    
    let action: DrawAction;
    
    if (tool === "pencil" || tool === "eraser") {
      action = {
        type: tool,
        points: currentPoints,
        color,
        size: brushSize,
      };
    } else if (startPoint && currentPoints.length > 0) {
      action = {
        type: tool,
        points: [startPoint, currentPoints[currentPoints.length - 1] || startPoint],
        color,
        size: brushSize,
      };
    } else {
      return;
    }
    
    setHistory((prev) => [...prev, action]);
    onDrawAction?.(action);
    setCurrentPoints([]);
    setStartPoint(null);
  };

  // Undo last action
  const handleUndo = () => {
    setHistory((prev) => prev.slice(0, -1));
  };

  // Clear canvas
  const handleClear = () => {
    setHistory([]);
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  // Download as image
  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const link = document.createElement("a");
    link.download = "whiteboard.png";
    link.href = canvas.toDataURL();
    link.click();
  };

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Toolbar */}
      {!isReadOnly && (
        <div className="flex items-center gap-2 p-2 border-b flex-wrap">
          {/* Tools */}
          <div className="flex items-center gap-1 border-r pr-2">
            <Button
              variant={tool === "pencil" ? "default" : "ghost"}
              size="icon"
              onClick={() => setTool("pencil")}
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant={tool === "eraser" ? "default" : "ghost"}
              size="icon"
              onClick={() => setTool("eraser")}
            >
              <Eraser className="h-4 w-4" />
            </Button>
            <Button
              variant={tool === "line" ? "default" : "ghost"}
              size="icon"
              onClick={() => setTool("line")}
            >
              <Minus className="h-4 w-4" />
            </Button>
            <Button
              variant={tool === "rectangle" ? "default" : "ghost"}
              size="icon"
              onClick={() => setTool("rectangle")}
            >
              <Square className="h-4 w-4" />
            </Button>
            <Button
              variant={tool === "circle" ? "default" : "ghost"}
              size="icon"
              onClick={() => setTool("circle")}
            >
              <Circle className="h-4 w-4" />
            </Button>
          </div>

          {/* Color picker */}
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" className="relative">
                <Palette className="h-4 w-4" />
                <div
                  className="absolute bottom-1 right-1 w-2 h-2 rounded-full border"
                  style={{ backgroundColor: color }}
                />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-2">
              <div className="flex gap-1 flex-wrap max-w-[140px]">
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
          <div className="flex items-center gap-2 px-2 border-r">
            <span className="text-xs text-muted-foreground w-4">{brushSize}</span>
            <Slider
              value={[brushSize]}
              onValueChange={([value]) => setBrushSize(value)}
              min={1}
              max={20}
              step={1}
              className="w-24"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={handleUndo}>
              <Undo2 className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={handleClear}>
              <Trash2 className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={handleDownload}>
              <Download className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Canvas */}
      <div ref={containerRef} className="flex-1 overflow-hidden bg-white">
        <canvas
          ref={canvasRef}
          className={cn("touch-none", isReadOnly ? "cursor-default" : "cursor-crosshair")}
          onMouseDown={handleStart}
          onMouseMove={handleMove}
          onMouseUp={handleEnd}
          onMouseLeave={handleEnd}
          onTouchStart={handleStart}
          onTouchMove={handleMove}
          onTouchEnd={handleEnd}
        />
      </div>
    </div>
  );
};

export default Whiteboard;
