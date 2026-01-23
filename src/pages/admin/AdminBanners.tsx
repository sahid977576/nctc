import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, GripVertical, Eye, EyeOff, Upload, X, Image as ImageIcon, Copy, Sparkles, Loader2 } from "lucide-react";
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
  link_url: string | null;
  is_active: boolean;
  display_order: number;
  image_url: string | null;
}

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
              alt={banner.title} 
              className="h-16 w-28 object-cover rounded border bg-muted/30 flex-shrink-0"
            />
          ) : (
            <div className="h-16 w-28 rounded border bg-muted/30 flex items-center justify-center flex-shrink-0">
              <ImageIcon className="h-6 w-6 text-muted-foreground" />
            </div>
          )}
          
          <div className="flex-1">
            <h3 className="font-semibold">{banner.title || "Untitled Banner"}</h3>
            {banner.link_url && (
              <p className="text-sm text-muted-foreground truncate max-w-xs">
                Link: {banner.link_url}
              </p>
            )}
            {!banner.image_url && (
              <p className="text-sm text-destructive">No image uploaded</p>
            )}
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
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [showAISection, setShowAISection] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [formData, setFormData] = useState({
    title: "",
    link_url: "",
    is_active: true,
    image_url: "" as string | null,
  });

  const { data: banners = [], isLoading } = useQuery({
    queryKey: ["admin-banners"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("banners")
        .select("id, title, link_url, is_active, display_order, image_url")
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
          .update({
            title: banner.title,
            link_url: banner.link_url || null,
            is_active: banner.is_active,
            image_url: banner.image_url,
          })
          .eq("id", editingBanner.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("banners").insert([{
          title: banner.title || "Banner",
          link_url: banner.link_url || null,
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
        link_url: banner.link_url,
        is_active: false,
        display_order: banners.length,
        image_url: banner.image_url,
      }]);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-banners"] });
      toast.success("Banner duplicated!");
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
      link_url: "",
      is_active: true,
      image_url: null,
    });
    setEditingBanner(null);
    setIsDialogOpen(false);
    setAiPrompt("");
    setShowAISection(false);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error("Please select an image file");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be less than 5MB");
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
      toast.success("Image uploaded!");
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

  const generateAIImage = async () => {
    if (!aiPrompt.trim()) {
      toast.error("Please enter a description for the banner");
      return;
    }

    setIsGeneratingAI(true);
    try {
      const { data, error } = await supabase.functions.invoke('ai-banner-image', {
        body: { prompt: aiPrompt }
      });

      if (error) throw error;

      if (data.error) {
        throw new Error(data.error);
      }

      if (data.image_url) {
        setFormData({ ...formData, image_url: data.image_url });
        toast.success("AI banner image generated successfully!");
        setShowAISection(false);
        setAiPrompt("");
      }
    } catch (error: any) {
      console.error("AI generation error:", error);
      toast.error(error.message || "Failed to generate AI banner image");
    } finally {
      setIsGeneratingAI(false);
    }
  };

  const handleEdit = (banner: Banner) => {
    setEditingBanner(banner);
    setFormData({
      title: banner.title || "",
      link_url: banner.link_url || "",
      is_active: banner.is_active,
      image_url: banner.image_url || null,
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.image_url) {
      toast.error("Please upload a banner image");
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
            <p className="text-muted-foreground">Upload banner images for homepage carousel</p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={() => resetForm()}>
                <Plus className="h-4 w-4 mr-2" />
                Add Banner
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{editingBanner ? "Edit Banner" : "Upload New Banner"}</DialogTitle>
              </DialogHeader>
              
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Image Upload */}
                <div className="space-y-3">
                  <Label>Banner Image *</Label>
                  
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
                        className="w-full h-40 object-cover rounded-lg border"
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
                    <div className="space-y-3">
                      {/* Upload or AI Generate Options */}
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          className="flex-1 h-24 border-dashed flex flex-col gap-1"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isUploading || isGeneratingAI}
                        >
                          {isUploading ? (
                            <>
                              <Loader2 className="h-6 w-6 animate-spin" />
                              <span className="text-xs">Uploading...</span>
                            </>
                          ) : (
                            <>
                              <Upload className="h-6 w-6 text-muted-foreground" />
                              <span className="text-xs text-muted-foreground">Upload Image</span>
                            </>
                          )}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          className="flex-1 h-24 border-dashed flex flex-col gap-1 border-primary/50 hover:border-primary hover:bg-primary/5"
                          onClick={() => setShowAISection(!showAISection)}
                          disabled={isUploading || isGeneratingAI}
                        >
                          <Sparkles className="h-6 w-6 text-primary" />
                          <span className="text-xs text-primary font-medium">Generate with AI</span>
                        </Button>
                      </div>
                      
                      {/* AI Generation Section */}
                      {showAISection && (
                        <div className="p-4 border rounded-lg bg-primary/5 border-primary/20 space-y-3">
                          <div className="flex items-center gap-2">
                            <Sparkles className="h-4 w-4 text-primary" />
                            <Label className="text-sm font-medium text-primary">AI Banner Generator</Label>
                          </div>
                          <Textarea
                            placeholder="Describe the banner you want, e.g., 'A modern banner for summer computer courses with vibrant blue and orange colors'"
                            value={aiPrompt}
                            onChange={(e) => setAiPrompt(e.target.value)}
                            className="min-h-[80px] text-sm"
                            disabled={isGeneratingAI}
                          />
                          <Button
                            type="button"
                            onClick={generateAIImage}
                            disabled={isGeneratingAI || !aiPrompt.trim()}
                            className="w-full"
                          >
                            {isGeneratingAI ? (
                              <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Generating... (may take 30-60s)
                              </>
                            ) : (
                              <>
                                <Sparkles className="h-4 w-4 mr-2" />
                                Generate Banner Image
                              </>
                            )}
                          </Button>
                          <p className="text-xs text-muted-foreground text-center">
                            Powered by Lovable AI
                          </p>
                        </div>
                      )}
                      
                      {!showAISection && (
                        <p className="text-xs text-muted-foreground text-center">
                          Recommended: 2659×1773px • Max 5MB
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Title (optional, for admin reference) */}
                <div className="space-y-2">
                  <Label htmlFor="title">Title (for reference)</Label>
                  <Input
                    id="title"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="e.g., Summer Sale Banner"
                  />
                </div>

                {/* Link URL */}
                <div className="space-y-2">
                  <Label htmlFor="link_url">Link URL (optional)</Label>
                  <Input
                    id="link_url"
                    value={formData.link_url}
                    onChange={(e) => setFormData({ ...formData, link_url: e.target.value })}
                    placeholder="/courses or https://example.com"
                  />
                  <p className="text-xs text-muted-foreground">
                    Where users go when they click the banner
                  </p>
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
                  <Button type="submit" disabled={saveBanner.isPending || !formData.image_url}>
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
              <ImageIcon className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground mb-4">No banners yet</p>
              <Button onClick={() => setIsDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Upload your first banner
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
