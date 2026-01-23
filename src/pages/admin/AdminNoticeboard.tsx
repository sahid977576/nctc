import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Bell, Calendar, Video, AlertTriangle, Info, Megaphone } from "lucide-react";
import { format } from "date-fns";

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
  const [editingNotice, setEditingNotice] = useState<Notice | null>(null);
  const [formData, setFormData] = useState({
    content: "",
    notice_type: "general",
    priority: 0,
    is_active: true,
    starts_at: "",
    expires_at: "",
  });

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

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Admin"}>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Noticeboard Management</h1>
            <p className="text-muted-foreground">
              Manage notices displayed on the homepage. Live class notices are auto-generated.
            </p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={() => resetForm()}>
                <Plus className="h-4 w-4 mr-2" />
                Add Notice
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{editingNotice ? "Edit Notice" : "Create New Notice"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="content">Notice Content *</Label>
                  <Textarea
                    id="content"
                    value={formData.content}
                    onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                    placeholder="Enter your notice message..."
                    rows={3}
                  />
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
                        <p className="text-sm">{notice.content}</p>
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
