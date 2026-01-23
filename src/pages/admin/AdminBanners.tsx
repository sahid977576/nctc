import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, GripVertical, Eye, EyeOff, Settings, Clock, Zap, Upload, X, Image as ImageIcon, Sparkles, ArrowRight, Monitor, Copy, Wand2, Loader2 } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

interface Banner {
  id: string;
  title: string;
  subtitle: string | null;
  link_url: string | null;
  link_text: string | null;
  bg_color: string;
  animation_type: string;
  animation_duration_ms: number;
  rotation_interval_ms: number;
  is_active: boolean;
  display_order: number;
  image_url: string | null;
}

const ANIMATION_TYPES = [
  { value: "slide", label: "Slide", description: "Smooth horizontal slide" },
  { value: "fade", label: "Fade", description: "Fade in/out transition" },
  { value: "zoom", label: "Zoom", description: "Zoom in effect" },
  { value: "bounce", label: "Bounce", description: "Bouncy entrance" },
  { value: "flip", label: "Flip", description: "3D flip animation" },
  { value: "rotate", label: "Rotate", description: "Rotating entrance" },
];

const BG_COLORS = [
  { value: "primary", label: "Primary Blue" },
  { value: "accent", label: "Accent Gold" },
  { value: "success", label: "Success Green" },
  { value: "destructive", label: "Alert Red" },
  { value: "gradient-hero", label: "Hero Gradient" },
  { value: "gradient-admin", label: "Admin Gradient" },
];

const BG_CLASSES: Record<string, string> = {
  primary: "bg-gradient-to-r from-primary via-primary/90 to-primary",
  accent: "bg-gradient-to-r from-accent via-accent/90 to-accent",
  success: "bg-gradient-to-r from-success via-success/90 to-success",
  destructive: "bg-gradient-to-r from-destructive via-destructive/90 to-destructive",
  "gradient-hero": "bg-gradient-to-r from-primary via-accent to-primary",
  "gradient-admin": "bg-gradient-to-r from-muted via-secondary to-muted",
};

// Sortable Banner Card Component
interface SortableBannerCardProps {
  banner: Banner;
  onToggleActive: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

const SortableBannerCard = ({ banner, onToggleActive, onEdit, onDuplicate, onDelete }: SortableBannerCardProps) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: banner.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : undefined,
  };

  return (
    <Card
      ref={setNodeRef}
      style={style}
      className={cn(
        "transition-all",
        !banner.is_active && "opacity-60",
        isDragging && "shadow-lg ring-2 ring-primary"
      )}
    >
      <CardContent className="p-4">
        <div className="flex items-center gap-4">
          <div
            {...attributes}
            {...listeners}
            className="cursor-grab active:cursor-grabbing touch-none"
          >
            <GripVertical className="h-5 w-5 text-muted-foreground" />
          </div>
          
          {/* Image thumbnail */}
          {banner.image_url ? (
            <img 
              src={banner.image_url} 
              alt="" 
              className="h-12 w-12 object-contain rounded border bg-muted/30 flex-shrink-0"
            />
          ) : (
            <div className="h-12 w-12 rounded border bg-muted/30 flex items-center justify-center flex-shrink-0">
              <ImageIcon className="h-5 w-5 text-muted-foreground" />
            </div>
          )}
          
          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-semibold">{banner.title}</h3>
              <span className="text-xs px-2 py-0.5 rounded-full bg-secondary text-secondary-foreground">
                {ANIMATION_TYPES.find((a) => a.value === banner.animation_type)?.label}
              </span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-accent text-accent-foreground">
                {BG_COLORS.find((c) => c.value === banner.bg_color)?.label}
              </span>
            </div>
            {banner.subtitle && (
              <p className="text-sm text-muted-foreground">{banner.subtitle}</p>
            )}
            <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <Zap className="h-3 w-3" />
                {banner.animation_duration_ms || 1000}ms animation
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {((banner.rotation_interval_ms || 4000) / 1000).toFixed(1)}s display
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={onToggleActive}>
              {banner.is_active ? (
                <Eye className="h-4 w-4 text-success" />
              ) : (
                <EyeOff className="h-4 w-4 text-muted-foreground" />
              )}
            </Button>
            <Button variant="ghost" size="icon" onClick={onEdit}>
              <Pencil className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={onDuplicate} title="Duplicate banner">
              <Copy className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={onDelete}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

const AdminBanners = () => {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState<Banner | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [formData, setFormData] = useState({
    title: "",
    subtitle: "",
    link_url: "",
    link_text: "Learn More",
    bg_color: "primary",
    animation_type: "slide",
    animation_duration_ms: 1000,
    rotation_interval_ms: 4000,
    is_active: true,
    image_url: "" as string | null,
  });

  const { data: banners = [], isLoading } = useQuery({
    queryKey: ["admin-banners"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("banners")
        .select("*")
        .order("display_order", { ascending: true });
      if (error) throw error;
      return data as Banner[];
    },
  });

  const saveBanner = useMutation({
    mutationFn: async (banner: Partial<Banner>) => {
      if (editingBanner) {
        const { error } = await supabase
          .from("banners")
          .update(banner)
          .eq("id", editingBanner.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("banners").insert([{
          title: banner.title!,
          subtitle: banner.subtitle,
          link_url: banner.link_url,
          link_text: banner.link_text,
          bg_color: banner.bg_color,
          animation_type: banner.animation_type,
          animation_duration_ms: banner.animation_duration_ms,
          rotation_interval_ms: banner.rotation_interval_ms,
          is_active: banner.is_active,
          display_order: banners.length,
          image_url: banner.image_url,
        }]);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-banners"] });
      queryClient.invalidateQueries({ queryKey: ["public-banners"] });
      toast.success(editingBanner ? "Banner updated!" : "Banner created!");
      resetForm();
    },
    onError: (error) => {
      toast.error("Failed to save banner: " + error.message);
    },
  });

  const deleteBanner = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("banners").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-banners"] });
      queryClient.invalidateQueries({ queryKey: ["public-banners"] });
      toast.success("Banner deleted!");
    },
  });

  const toggleActive = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase
        .from("banners")
        .update({ is_active })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-banners"] });
      queryClient.invalidateQueries({ queryKey: ["public-banners"] });
    },
  });

  const duplicateBanner = useMutation({
    mutationFn: async (banner: Banner) => {
      const { error } = await supabase.from("banners").insert([{
        title: `${banner.title} (Copy)`,
        subtitle: banner.subtitle,
        link_url: banner.link_url,
        link_text: banner.link_text,
        bg_color: banner.bg_color,
        animation_type: banner.animation_type,
        animation_duration_ms: banner.animation_duration_ms,
        rotation_interval_ms: banner.rotation_interval_ms,
        is_active: false, // Start as inactive so admin can review
        display_order: banners.length,
        image_url: banner.image_url,
      }]);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-banners"] });
      toast.success("Banner duplicated! The copy is set to inactive.");
    },
    onError: (error) => {
      toast.error("Failed to duplicate banner: " + error.message);
    },
  });

  const reorderBanners = useMutation({
    mutationFn: async (reorderedBanners: { id: string; display_order: number }[]) => {
      const promises = reorderedBanners.map(({ id, display_order }) =>
        supabase.from("banners").update({ display_order }).eq("id", id)
      );
      const results = await Promise.all(promises);
      const errors = results.filter((r) => r.error);
      if (errors.length > 0) throw new Error("Failed to update order");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-banners"] });
      queryClient.invalidateQueries({ queryKey: ["public-banners"] });
      toast.success("Banner order updated!");
    },
    onError: () => {
      toast.error("Failed to update banner order");
    },
  });

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = banners.findIndex((b) => b.id === active.id);
      const newIndex = banners.findIndex((b) => b.id === over.id);
      
      const reordered = arrayMove(banners, oldIndex, newIndex);
      const updates = reordered.map((banner, index) => ({
        id: banner.id,
        display_order: index,
      }));
      
      reorderBanners.mutate(updates);
    }
  };

  const resetForm = () => {
    setFormData({
      title: "",
      subtitle: "",
      link_url: "",
      link_text: "Learn More",
      bg_color: "primary",
      animation_type: "slide",
      animation_duration_ms: 1000,
      rotation_interval_ms: 4000,
      is_active: true,
      image_url: null,
    });
    setEditingBanner(null);
    setIsDialogOpen(false);
    setAiPrompt("");
  };

  const handleAIGenerate = async () => {
    if (!aiPrompt.trim()) {
      toast.error("Please enter a prompt describing your banner");
      return;
    }

    setIsGenerating(true);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-banner-generator`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({ prompt: aiPrompt }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to generate banner");
      }

      const generated = await response.json();
      
      setFormData(prev => ({
        ...prev,
        title: generated.title || prev.title,
        subtitle: generated.subtitle || prev.subtitle,
        link_text: generated.link_text || prev.link_text,
        bg_color: generated.suggested_bg_color || prev.bg_color,
        animation_type: generated.suggested_animation || prev.animation_type,
      }));

      toast.success("Banner content generated! Review and adjust as needed.");
    } catch (error: any) {
      console.error("AI generation error:", error);
      toast.error(error.message || "Failed to generate banner content");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error("Please select an image file");
      return;
    }

    // Validate file size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Image must be less than 2MB");
      return;
    }

    setIsUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `banner-${Date.now()}.${fileExt}`;
      const filePath = `banners/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('certificate-assets')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('certificate-assets')
        .getPublicUrl(filePath);

      setFormData({ ...formData, image_url: urlData.publicUrl });
      toast.success("Image uploaded successfully!");
    } catch (error: any) {
      toast.error("Failed to upload image: " + error.message);
    } finally {
      setIsUploading(false);
    }
  };

  const removeImage = () => {
    setFormData({ ...formData, image_url: null });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleEdit = (banner: Banner) => {
    setEditingBanner(banner);
    setFormData({
      title: banner.title,
      subtitle: banner.subtitle || "",
      link_url: banner.link_url || "",
      link_text: banner.link_text || "Learn More",
      bg_color: banner.bg_color,
      animation_type: banner.animation_type,
      animation_duration_ms: banner.animation_duration_ms || 1000,
      rotation_interval_ms: banner.rotation_interval_ms || 4000,
      is_active: banner.is_active,
      image_url: banner.image_url || null,
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      toast.error("Title is required");
      return;
    }
    saveBanner.mutate(formData);
  };

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Admin"}>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Promotional Banners</h1>
            <p className="text-muted-foreground">Manage homepage banners with custom animations and timing</p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={() => resetForm()}>
                <Plus className="h-4 w-4 mr-2" />
                Add Banner
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingBanner ? "Edit Banner" : "Create New Banner"}</DialogTitle>
              </DialogHeader>
              
              {/* Live Preview */}
              <div className="space-y-3">
                <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide flex items-center gap-2">
                  <Monitor className="h-4 w-4" />
                  Live Preview
                </h3>
                <div 
                  className={cn(
                    "relative text-primary-foreground py-3 px-4 rounded-lg overflow-hidden shadow-lg",
                    BG_CLASSES[formData.bg_color] || BG_CLASSES.primary
                  )}
                >
                  {/* Animated background particles */}
                  <div className="absolute inset-0 overflow-hidden pointer-events-none">
                    {[...Array(6)].map((_, i) => (
                      <div
                        key={i}
                        className="absolute w-2 h-2 bg-white/20 rounded-full animate-float"
                        style={{
                          left: `${10 + i * 15}%`,
                          top: `${20 + (i % 3) * 30}%`,
                          animationDelay: `${i * 0.3}s`,
                          animationDuration: `${3 + (i % 2)}s`,
                        }}
                      />
                    ))}
                  </div>
                  
                  <div className="relative flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-6 text-center sm:text-left">
                    {/* Banner Image/Logo */}
                    {formData.image_url && (
                      <img 
                        src={formData.image_url} 
                        alt="" 
                        className="h-8 w-auto object-contain flex-shrink-0"
                      />
                    )}
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-5 w-5 animate-pulse" />
                      <span className="font-bold text-lg">
                        {formData.title || "Banner Title"}
                      </span>
                    </div>
                    {formData.subtitle && (
                      <span className="text-sm opacity-90">{formData.subtitle}</span>
                    )}
                    {formData.link_url && formData.link_text && (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="group pointer-events-none"
                      >
                        {formData.link_text}
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground text-center">
                  This is how your banner will appear on the homepage
                </p>
              </div>

              {/* AI Generation Section */}
              <div className="space-y-3 p-4 border rounded-lg bg-gradient-to-r from-primary/5 to-accent/5">
                <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide flex items-center gap-2">
                  <Wand2 className="h-4 w-4 text-primary" />
                  AI Banner Generator
                </h3>
                <div className="space-y-2">
                  <Textarea
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Describe the banner you want... e.g., 'Promote our new web development course with summer discount' or 'Announce free trial for first-time students'"
                    className="min-h-[80px] resize-none"
                    disabled={isGenerating}
                  />
                  <Button
                    type="button"
                    onClick={handleAIGenerate}
                    disabled={isGenerating || !aiPrompt.trim()}
                    className="w-full"
                    variant="outline"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4 mr-2" />
                        Generate Banner Content
                      </>
                    )}
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    AI will generate title, subtitle, and suggest styling. You can edit everything after generation.
                  </p>
                </div>
              </div>
              
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Basic Info */}
                <div className="space-y-4">
                  <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">Content</h3>
                  <div className="space-y-2">
                    <Label htmlFor="title">Title *</Label>
                    <Input
                      id="title"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      placeholder="e.g., Special Offer - 50% Off!"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="subtitle">Subtitle</Label>
                    <Input
                      id="subtitle"
                      value={formData.subtitle}
                      onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })}
                      placeholder="e.g., Limited time only"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="link_url">Link URL</Label>
                      <Input
                        id="link_url"
                        value={formData.link_url}
                        onChange={(e) => setFormData({ ...formData, link_url: e.target.value })}
                        placeholder="/courses"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="link_text">Button Text</Label>
                      <Input
                        id="link_text"
                        value={formData.link_text}
                        onChange={(e) => setFormData({ ...formData, link_text: e.target.value })}
                        placeholder="Learn More"
                      />
                    </div>
                  </div>
                </div>

                {/* Image Upload */}
                <div className="space-y-4">
                  <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide flex items-center gap-2">
                    <ImageIcon className="h-4 w-4" />
                    Banner Image/Logo (Optional)
                  </h3>
                  
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleImageUpload}
                    accept="image/*"
                    className="hidden"
                  />
                  
                  {formData.image_url ? (
                    <div className="relative group">
                      <img 
                        src={formData.image_url} 
                        alt="Banner preview" 
                        className="w-full h-32 object-contain rounded-lg border bg-muted/30"
                      />
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={removeImage}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full h-24 border-dashed flex flex-col gap-2"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                    >
                      {isUploading ? (
                        <>
                          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
                          <span className="text-sm">Uploading...</span>
                        </>
                      ) : (
                        <>
                          <Upload className="h-6 w-6 text-muted-foreground" />
                          <span className="text-sm text-muted-foreground">Click to upload image or logo</span>
                          <span className="text-xs text-muted-foreground">Max 2MB • PNG, JPG, WebP</span>
                        </>
                      )}
                    </Button>
                  )}
                </div>

                {/* Appearance */}
                <div className="space-y-4">
                  <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">Appearance</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Background Style</Label>
                      <Select
                        value={formData.bg_color}
                        onValueChange={(value) => setFormData({ ...formData, bg_color: value })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {BG_COLORS.map((color) => (
                            <SelectItem key={color.value} value={color.value}>
                              {color.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Animation Type</Label>
                      <Select
                        value={formData.animation_type}
                        onValueChange={(value) => setFormData({ ...formData, animation_type: value })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ANIMATION_TYPES.map((anim) => (
                            <SelectItem key={anim.value} value={anim.value}>
                              <div>
                                <span>{anim.label}</span>
                                <span className="text-xs text-muted-foreground ml-2">- {anim.description}</span>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                {/* Timing Controls */}
                <div className="space-y-4">
                  <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide flex items-center gap-2">
                    <Settings className="h-4 w-4" />
                    Animation & Timing
                  </h3>
                  
                  <div className="space-y-4 p-4 bg-muted/30 rounded-lg">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <Label className="flex items-center gap-2">
                          <Zap className="h-4 w-4 text-accent" />
                          Animation Speed
                        </Label>
                        <span className="text-sm font-mono bg-background px-2 py-1 rounded">
                          {formData.animation_duration_ms}ms
                        </span>
                      </div>
                      <Slider
                        value={[formData.animation_duration_ms]}
                        onValueChange={([value]) => setFormData({ ...formData, animation_duration_ms: value })}
                        min={200}
                        max={3000}
                        step={100}
                        className="w-full"
                      />
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>Fast (200ms)</span>
                        <span>Slow (3000ms)</span>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <Label className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-accent" />
                          Display Duration (before next banner)
                        </Label>
                        <span className="text-sm font-mono bg-background px-2 py-1 rounded">
                          {(formData.rotation_interval_ms / 1000).toFixed(1)}s
                        </span>
                      </div>
                      <Slider
                        value={[formData.rotation_interval_ms]}
                        onValueChange={([value]) => setFormData({ ...formData, rotation_interval_ms: value })}
                        min={2000}
                        max={30000}
                        step={500}
                        className="w-full"
                      />
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>Quick (2s)</span>
                        <span>Long (30s)</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <Switch
                    id="is_active"
                    checked={formData.is_active}
                    onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                  />
                  <Label htmlFor="is_active">Active</Label>
                </div>

                <div className="flex justify-end gap-2 pt-4">
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saveBanner.isPending}>
                    {saveBanner.isPending ? "Saving..." : editingBanner ? "Update" : "Create"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : banners.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <p className="text-muted-foreground mb-4">No banners yet</p>
              <Button onClick={() => setIsDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Create your first banner
              </Button>
            </CardContent>
          </Card>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext items={banners.map(b => b.id)} strategy={verticalListSortingStrategy}>
              <div className="space-y-3">
                {banners.map((banner) => (
                  <SortableBannerCard
                    key={banner.id}
                    banner={banner}
                    onToggleActive={() => toggleActive.mutate({ id: banner.id, is_active: !banner.is_active })}
                    onEdit={() => handleEdit(banner)}
                    onDuplicate={() => duplicateBanner.mutate(banner)}
                    onDelete={() => {
                      if (confirm("Delete this banner?")) {
                        deleteBanner.mutate(banner.id);
                      }
                    }}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AdminBanners;
