import { useState } from "react";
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
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Bell, Calendar, Video, AlertTriangle, Info, Megaphone, Settings, Clock, Sparkles, Loader2 } from "lucide-react";
import { format } from "date-fns";
import RichTextEditor from "@/components/ui/rich-text-editor";

interface Notice {
  id: string;
  content: string;
  notice_type: string;
  priority: number;
  is_active: boolean;
  starts_at: string | null;
  expires_at: string | null;
  related_live_class_id: string | null;
  created_at: string;
}

const NOTICE_TYPES = [
  { value: "general", label: "General", icon: Info, color: "bg-blue-500" },
  { value: "important", label: "Important", icon: AlertTriangle, color: "bg-orange-500" },
  { value: "announcement", label: "Announcement", icon: Megaphone, color: "bg-purple-500" },
  { value: "event", label: "Event", icon: Calendar, color: "bg-green-500" },
  { value: "live_class_scheduled", label: "Live Class (Auto)", icon: Video, color: "bg-red-500" },
  { value: "live_class_live", label: "Live Now (Auto)", icon: Video, color: "bg-red-600" },
];

const AdminNoticeboard = () => {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [editingNotice, setEditingNotice] = useState<Notice | null>(null);
  const [formData, setFormData] = useState({
    content: "",
    notice_type: "general",
    priority: 0,
    is_active: true,
    starts_at: "",
    expires_at: "",
  });
  const [aiPrompt, setAiPrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);

  // Fetch scroll speed setting
  const { data: scrollSpeed = 4 } = useQuery({
    queryKey: ["noticeboard-scroll-speed-admin"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payment_settings")
        .select("setting_value")
        .eq("setting_key", "noticeboard_scroll_speed")
        .single();
      if (error) return 4;
      return parseInt(data?.setting_value || "4", 10);
    },
  });

  const [localScrollSpeed, setLocalScrollSpeed] = useState(scrollSpeed);

  const { data: notices = [], isLoading } = useQuery({
    queryKey: ["admin-notices"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("noticeboard")
        .select("*")
        .order("priority", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Notice[];
    },
  });

  const saveScrollSpeed = useMutation({
    mutationFn: async (speed: number) => {
      const { error } = await supabase
        .from("payment_settings")
        .update({ setting_value: speed.toString() })
        .eq("setting_key", "noticeboard_scroll_speed");
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["noticeboard-scroll-speed"] });
      queryClient.invalidateQueries({ queryKey: ["noticeboard-scroll-speed-admin"] });
      toast.success("Scroll speed updated!");
      setIsSettingsOpen(false);
    },
  });

  const saveNotice = useMutation({
    mutationFn: async (notice: Partial<Notice>) => {
      if (editingNotice) {
        const { error } = await supabase
          .from("noticeboard")
          .update({
            content: notice.content,
            notice_type: notice.notice_type,
            priority: notice.priority,
            is_active: notice.is_active,
            starts_at: notice.starts_at || null,
            expires_at: notice.expires_at || null,
          })
          .eq("id", editingNotice.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("noticeboard").insert([{
          content: notice.content!,
          notice_type: notice.notice_type,
          priority: notice.priority,
          is_active: notice.is_active,
          starts_at: notice.starts_at || null,
          expires_at: notice.expires_at || null,
        }]);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-notices"] });
      queryClient.invalidateQueries({ queryKey: ["public-noticeboard"] });
      toast.success(editingNotice ? "Notice updated!" : "Notice created!");
      resetForm();
    },
    onError: (error) => {
      toast.error("Failed to save notice: " + error.message);
    },
  });

  const deleteNotice = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("noticeboard").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-notices"] });
      queryClient.invalidateQueries({ queryKey: ["public-noticeboard"] });
      toast.success("Notice deleted!");
    },
  });

  const toggleActive = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase
        .from("noticeboard")
        .update({ is_active })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-notices"] });
      queryClient.invalidateQueries({ queryKey: ["public-noticeboard"] });
    },
  });

  const resetForm = () => {
    setFormData({
      content: "",
      notice_type: "general",
      priority: 0,
      is_active: true,
      starts_at: "",
      expires_at: "",
    });
    setEditingNotice(null);
    setIsDialogOpen(false);
    setAiPrompt("");
  };

  const generateWithAI = async () => {
    if (!aiPrompt.trim()) {
      toast.error("Please enter a description for the notice");
      return;
    }

    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-notice-writer", {
        body: { prompt: aiPrompt, noticeType: formData.notice_type },
      });

      if (error) throw error;

      if (data?.content) {
        setFormData((prev) => ({ ...prev, content: data.content }));
        toast.success("Notice generated! You can edit it before saving.");
        setAiPrompt("");
      } else {
        throw new Error("No content returned");
      }
    } catch (error: any) {
      console.error("AI generation error:", error);
      if (error.message?.includes("429")) {
        toast.error("Rate limit exceeded. Please try again later.");
      } else if (error.message?.includes("402")) {
        toast.error("AI credits exhausted. Please add credits.");
      } else {
        toast.error("Failed to generate notice. Please try again.");
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleEdit = (notice: Notice) => {
    if (notice.notice_type.startsWith("live_class")) {
      toast.info("Live class notices are auto-generated and cannot be edited");
      return;
    }
    setEditingNotice(notice);
    setFormData({
      content: notice.content,
      notice_type: notice.notice_type,
      priority: notice.priority,
      is_active: notice.is_active,
      starts_at: notice.starts_at ? format(new Date(notice.starts_at), "yyyy-MM-dd'T'HH:mm") : "",
      expires_at: notice.expires_at ? format(new Date(notice.expires_at), "yyyy-MM-dd'T'HH:mm") : "",
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.content.trim()) {
      toast.error("Content is required");
      return;
    }
    saveNotice.mutate(formData);
  };

  const getNoticeTypeInfo = (type: string) => {
    return NOTICE_TYPES.find((t) => t.value === type) || NOTICE_TYPES[0];
  };

  // Strip HTML for preview
  const stripHtml = (html: string) => {
    const div = document.createElement("div");
    div.innerHTML = html;
    return div.textContent || div.innerText || "";
  };

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Admin"}>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Noticeboard Management</h1>
            <p className="text-muted-foreground">
              Manage notices with rich text formatting. Live class notices are auto-generated.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {/* Settings Dialog */}
            <Dialog open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" onClick={() => setLocalScrollSpeed(scrollSpeed)}>
                  <Settings className="h-4 w-4 mr-2" />
                  Settings
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Noticeboard Settings</DialogTitle>
                </DialogHeader>
                <div className="space-y-6 py-4">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <Label className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-accent" />
                        Scroll Speed (seconds per notice)
                      </Label>
                      <span className="text-sm font-mono bg-muted px-2 py-1 rounded">
                        {localScrollSpeed}s
                      </span>
                    </div>
                    <Slider
                      value={[localScrollSpeed]}
                      onValueChange={([value]) => setLocalScrollSpeed(value)}
                      min={1}
                      max={15}
                      step={1}
                      className="w-full"
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Fast (1s)</span>
                      <span>Slow (15s)</span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      This controls how fast notices scroll in the noticeboard. Lower values = faster scrolling.
                    </p>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={() => setIsSettingsOpen(false)}>
                      Cancel
                    </Button>
                    <Button 
                      onClick={() => saveScrollSpeed.mutate(localScrollSpeed)}
                      disabled={saveScrollSpeed.isPending}
                    >
                      {saveScrollSpeed.isPending ? "Saving..." : "Save Settings"}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            {/* Add Notice Dialog */}
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={() => resetForm()}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Notice
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>{editingNotice ? "Edit Notice" : "Create New Notice"}</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                  {/* AI Writing Assistant */}
                  <Card className="border-dashed border-accent/50 bg-accent/5">
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-center gap-2 text-accent">
                        <Sparkles className="h-4 w-4" />
                        <span className="font-medium text-sm">AI Writing Assistant</span>
                      </div>
                      <div className="flex gap-2">
                        <Textarea
                          placeholder="Describe what you want to announce... e.g., 'Holiday on 26th January for Republic Day' or 'New batch starting next Monday for DCA course'"
                          value={aiPrompt}
                          onChange={(e) => setAiPrompt(e.target.value)}
                          className="min-h-[60px] text-sm"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          onClick={generateWithAI}
                          disabled={isGenerating || !aiPrompt.trim()}
                          className="shrink-0"
                        >
                          {isGenerating ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Sparkles className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Describe your notice briefly and AI will write it professionally.
                      </p>
                    </CardContent>
                  </Card>

                  <div className="space-y-2">
                    <Label htmlFor="content">Notice Content *</Label>
                    <RichTextEditor
                      value={formData.content}
                      onChange={(value) => setFormData({ ...formData, content: value })}
                      placeholder="Enter your notice message..."
                    />
                    <p className="text-xs text-muted-foreground">
                      Use the toolbar above to format text with bold, italic, headings, lists, and alignment.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Notice Type</Label>
                      <Select
                        value={formData.notice_type}
                        onValueChange={(value) => setFormData({ ...formData, notice_type: value })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {NOTICE_TYPES.filter((t) => !t.value.startsWith("live_class")).map((type) => (
                            <SelectItem key={type.value} value={type.value}>
                              <div className="flex items-center gap-2">
                                <type.icon className="h-4 w-4" />
                                {type.label}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="priority">Priority (higher = top)</Label>
                      <Input
                        id="priority"
                        type="number"
                        value={formData.priority}
                        onChange={(e) => setFormData({ ...formData, priority: parseInt(e.target.value) || 0 })}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="starts_at">Start Date/Time</Label>
                      <Input
                        id="starts_at"
                        type="datetime-local"
                        value={formData.starts_at}
                        onChange={(e) => setFormData({ ...formData, starts_at: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="expires_at">Expires At</Label>
                      <Input
                        id="expires_at"
                        type="datetime-local"
                        value={formData.expires_at}
                        onChange={(e) => setFormData({ ...formData, expires_at: e.target.value })}
                      />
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
                    <Button type="submit" disabled={saveNotice.isPending}>
                      {saveNotice.isPending ? "Saving..." : editingNotice ? "Update" : "Create"}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Current Settings Display */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Settings className="h-4 w-4" />
              Current Settings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-6 text-sm">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <span>Scroll Speed: <strong>{scrollSpeed}s</strong> per notice</span>
              </div>
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-muted-foreground" />
                <span>Active Notices: <strong>{notices.filter(n => n.is_active).length}</strong></span>
              </div>
            </div>
          </CardContent>
        </Card>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : notices.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Bell className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground mb-4">No notices yet</p>
              <Button onClick={() => setIsDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Create your first notice
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {notices.map((notice) => {
              const typeInfo = getNoticeTypeInfo(notice.notice_type);
              const isAutoGenerated = notice.notice_type.startsWith("live_class");
              return (
                <Card
                  key={notice.id}
                  className={`transition-all ${!notice.is_active ? "opacity-60" : ""}`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start gap-4">
                      <div className={`p-2 rounded-lg ${typeInfo.color} text-white`}>
                        <typeInfo.icon className="h-5 w-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <Badge variant="outline">{typeInfo.label}</Badge>
                          {isAutoGenerated && (
                            <Badge variant="secondary" className="text-xs">Auto-generated</Badge>
                          )}
                          <span className="text-xs text-muted-foreground">
                            Priority: {notice.priority}
                          </span>
                        </div>
                        <p className="text-sm line-clamp-2">{stripHtml(notice.content)}</p>
                        <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                          {notice.starts_at && (
                            <span>Starts: {format(new Date(notice.starts_at), "MMM d, h:mm a")}</span>
                          )}
                          {notice.expires_at && (
                            <span>Expires: {format(new Date(notice.expires_at), "MMM d, h:mm a")}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Switch
                          checked={notice.is_active}
                          onCheckedChange={(checked) =>
                            toggleActive.mutate({ id: notice.id, is_active: checked })
                          }
                        />
                        {!isAutoGenerated && (
                          <>
                            <Button variant="ghost" size="icon" onClick={() => handleEdit(notice)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                if (confirm("Delete this notice?")) {
                                  deleteNotice.mutate(notice.id);
                                }
                              }}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AdminNoticeboard;
