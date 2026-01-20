import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Video, Plus, Users, Trash2, Play, Pencil } from "lucide-react";
import { format } from "date-fns";
import LiveClassRoom from "@/components/live-class/LiveClassRoom";
import { generateSecureRoomName } from "@/components/live-class/JitsiMeeting";

const AdminLiveClasses = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<any>(null);
  const [activeClass, setActiveClass] = useState<any>(null);
  const [form, setForm] = useState({
    title: "",
    description: "",
    course_id: "",
    host_id: "",
    scheduled_at: "",
    duration_minutes: 60,
  });

  const { data: courses = [] } = useQuery({
    queryKey: ["courses-for-live"],
    queryFn: async () => {
      const { data } = await supabase.from("courses").select("id, title").eq("is_active", true);
      return data || [];
    },
  });

  // Fetch teachers for host selection
  const { data: teachers = [] } = useQuery({
    queryKey: ["teachers-for-live"],
    queryFn: async () => {
      const { data: teacherRoles } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "teacher");
      
      if (!teacherRoles || teacherRoles.length === 0) return [];
      
      const teacherIds = teacherRoles.map(r => r.user_id);
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("user_id", teacherIds);
      
      return profiles || [];
    },
  });

  const { data: liveClasses = [], isLoading } = useQuery({
    queryKey: ["admin-live-classes"],
    queryFn: async () => {
      // First fetch live classes
      const { data: classesData, error } = await supabase
        .from("live_classes")
        .select("*")
        .order("scheduled_at", { ascending: false });
      if (error) throw error;
      
      if (!classesData || classesData.length === 0) return [];
      
      // Get unique IDs
      const classIds = classesData.map(c => c.id);
      const courseIds = [...new Set(classesData.filter(c => c.course_id).map(c => c.course_id))];
      const hostIds = [...new Set(classesData.map(c => c.host_id))];
      
      // Fetch related data including attendees
      const [coursesRes, hostsRes, attendeesRes] = await Promise.all([
        courseIds.length > 0 
          ? supabase.from("courses").select("id, title").in("id", courseIds)
          : Promise.resolve({ data: [] }),
        supabase.from("profiles").select("id, full_name").in("id", hostIds),
        supabase.from("live_class_attendees").select("live_class_id, student_id, joined_at").in("live_class_id", classIds)
      ]);
      
      // Create lookup maps
      const courseMap: Record<string, any> = {};
      (coursesRes.data || []).forEach((c: any) => { courseMap[c.id] = c; });
      
      const hostMap: Record<string, any> = {};
      (hostsRes.data || []).forEach((h: any) => { hostMap[h.id] = h; });
      
      // Count attendees per class
      const attendeeCountMap: Record<string, number> = {};
      (attendeesRes.data || []).forEach((a: any) => {
        attendeeCountMap[a.live_class_id] = (attendeeCountMap[a.live_class_id] || 0) + 1;
      });
      
      // Combine data
      return classesData.map(lc => ({
        ...lc,
        courses: lc.course_id ? courseMap[lc.course_id] : null,
        host: hostMap[lc.host_id] || null,
        attendeeCount: attendeeCountMap[lc.id] || 0,
      }));
    },
  });

  const createClass = useMutation({
    mutationFn: async () => {
      // Auto-generate a secure room name for Jitsi
      const tempId = crypto.randomUUID();
      const jitsiRoomName = generateSecureRoomName(tempId);
      
      const { data: classData, error } = await supabase.from("live_classes").insert({
        title: form.title,
        description: form.description,
        course_id: form.course_id || null,
        scheduled_at: form.scheduled_at,
        duration_minutes: form.duration_minutes,
        host_id: form.host_id || profile?.id, // Use selected teacher or fallback to admin
        meeting_url: jitsiRoomName, // Store the Jitsi room name
      }).select().single();
      if (error) throw error;
      return classData;
    },
    onSuccess: async (classData) => {
      queryClient.invalidateQueries({ queryKey: ["admin-live-classes"] });
      setIsOpen(false);
      setForm({ title: "", description: "", course_id: "", host_id: "", scheduled_at: "", duration_minutes: 60 });
      toast({ title: "Live class scheduled!", description: "In-built video room created automatically." });

      // Send email notification to enrolled students
      try {
        await supabase.functions.invoke('send-live-class-notification', {
          body: {
            liveClassId: classData.id,
            notificationType: "scheduled",
          },
        });
        toast({ 
          title: "Notification Sent",
          description: "Students have been notified about the live class.",
        });
      } catch (notifyError) {
        console.error("Failed to send notification:", notifyError);
      }
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("live_classes").update({ status }).eq("id", id);
      if (error) throw error;
      return { id, status };
    },
    onSuccess: ({ id, status }) => {
      queryClient.invalidateQueries({ queryKey: ["admin-live-classes"] });
      if (status === "live") {
        const liveClass = liveClasses.find((lc: any) => lc.id === id);
        if (liveClass) {
          setActiveClass({ ...liveClass, status: "live" });
        }
        toast({ title: "Class is now live!" });
      } else {
        toast({ title: "Status updated!" });
      }
    },
  });

  const updateClass = useMutation({
    mutationFn: async (data: { id: string; title: string; description: string; course_id: string | null; host_id: string; scheduled_at: string; duration_minutes: number }) => {
      const { error } = await supabase.from("live_classes").update({
        title: data.title,
        description: data.description,
        course_id: data.course_id,
        host_id: data.host_id,
        scheduled_at: data.scheduled_at,
        duration_minutes: data.duration_minutes,
      }).eq("id", data.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-live-classes"] });
      setIsEditOpen(false);
      setEditingClass(null);
      toast({ title: "Live class updated!" });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const deleteClass = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("live_classes").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-live-classes"] });
      toast({ title: "Live class deleted" });
    },
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "live": return <Badge className="bg-green-500">Live Now</Badge>;
      case "completed": return <Badge variant="secondary">Completed</Badge>;
      case "cancelled": return <Badge variant="destructive">Cancelled</Badge>;
      default: return <Badge variant="outline">Scheduled</Badge>;
    }
  };

  const handleJoinClass = (lc: any) => {
    setActiveClass(lc);
  };

  const handleEditClass = (lc: any) => {
    setEditingClass({
      id: lc.id,
      title: lc.title,
      description: lc.description || "",
      course_id: lc.course_id || "",
      host_id: lc.host_id || "",
      scheduled_at: lc.scheduled_at ? new Date(lc.scheduled_at).toISOString().slice(0, 16) : "",
      duration_minutes: lc.duration_minutes,
    });
    setIsEditOpen(true);
  };

  const handleSaveEdit = () => {
    if (!editingClass) return;
    updateClass.mutate({
      id: editingClass.id,
      title: editingClass.title,
      description: editingClass.description,
      course_id: editingClass.course_id || null,
      host_id: editingClass.host_id,
      scheduled_at: editingClass.scheduled_at,
      duration_minutes: editingClass.duration_minutes,
    });
  };

  const handleLeaveClass = () => {
    setActiveClass(null);
  };

  const handleEndClass = () => {
    if (activeClass) {
      updateStatus.mutate({ id: activeClass.id, status: "completed" });
      setActiveClass(null);
    }
  };

  // If viewing an active class, show the live room
  if (activeClass) {
    return (
      <DashboardLayout role="admin" userName={profile?.full_name || "Admin"}>
        <LiveClassRoom
          liveClass={activeClass}
          userName={profile?.full_name || "Admin"}
          userEmail={profile?.email || undefined}
          userId={profile?.id}
          isHost={true}
          onLeave={handleLeaveClass}
          onEndClass={handleEndClass}
        />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Admin"}>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold">Live Classes</h1>
            <p className="text-muted-foreground">Manage and schedule live video classes with in-built conferencing</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" asChild>
              <a href="/admin/live-classes/attendance">
                <Users className="w-4 h-4 mr-2" />Attendance Report
              </a>
            </Button>
            <Dialog open={isOpen} onOpenChange={setIsOpen}>
              <DialogTrigger asChild>
                <Button><Plus className="w-4 h-4 mr-2" />Schedule Class</Button>
              </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Schedule Live Class</DialogTitle>
                <DialogDescription>Create a new live video session. A virtual room will be created automatically.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label>Title *</Label>
                  <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Class title" />
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What will be covered?" />
                </div>
                <div className="space-y-2">
                  <Label>Course (optional)</Label>
                  <Select value={form.course_id} onValueChange={(v) => setForm({ ...form, course_id: v })}>
                    <SelectTrigger><SelectValue placeholder="Select course" /></SelectTrigger>
                    <SelectContent>
                      {courses.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Assign Host/Teacher (optional)</Label>
                  <Select value={form.host_id} onValueChange={(v) => setForm({ ...form, host_id: v })}>
                    <SelectTrigger><SelectValue placeholder="Select teacher (defaults to you)" /></SelectTrigger>
                    <SelectContent>
                      {teachers.map((t: any) => <SelectItem key={t.id} value={t.id}>{t.full_name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">If not selected, you (admin) will be the host</p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Date & Time *</Label>
                    <Input type="datetime-local" value={form.scheduled_at} onChange={(e) => setForm({ ...form, scheduled_at: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label>Duration (min)</Label>
                    <Input type="number" value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: parseInt(e.target.value) })} />
                  </div>
                </div>
                <div className="bg-muted/50 rounded-lg p-3 flex items-start gap-2">
                  <Video className="w-5 h-5 text-primary mt-0.5" />
                  <div className="text-sm">
                    <p className="font-medium">In-built Video Conferencing</p>
                    <p className="text-muted-foreground">No external links needed. Video, audio, screen sharing, whiteboard, and chat are all included.</p>
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-4">
                  <Button variant="outline" onClick={() => setIsOpen(false)}>Cancel</Button>
                  <Button onClick={() => createClass.mutate()} disabled={!form.title || !form.scheduled_at}>Schedule</Button>
                </div>
              </div>
            </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Edit Live Class Dialog */}
        <Dialog open={isEditOpen} onOpenChange={(open) => { setIsEditOpen(open); if (!open) setEditingClass(null); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Live Class</DialogTitle>
              <DialogDescription>Update class details and reassign the host/teacher.</DialogDescription>
            </DialogHeader>
            {editingClass && (
              <div className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label>Title *</Label>
                  <Input value={editingClass.title} onChange={(e) => setEditingClass({ ...editingClass, title: e.target.value })} placeholder="Class title" />
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea value={editingClass.description} onChange={(e) => setEditingClass({ ...editingClass, description: e.target.value })} placeholder="What will be covered?" />
                </div>
                <div className="space-y-2">
                  <Label>Course (optional)</Label>
                  <Select value={editingClass.course_id} onValueChange={(v) => setEditingClass({ ...editingClass, course_id: v })}>
                    <SelectTrigger><SelectValue placeholder="Select course" /></SelectTrigger>
                    <SelectContent>
                      {courses.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Assign Host/Teacher *</Label>
                  <Select value={editingClass.host_id} onValueChange={(v) => setEditingClass({ ...editingClass, host_id: v })}>
                    <SelectTrigger><SelectValue placeholder="Select teacher" /></SelectTrigger>
                    <SelectContent>
                      {teachers.map((t: any) => <SelectItem key={t.id} value={t.id}>{t.full_name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Date & Time *</Label>
                    <Input type="datetime-local" value={editingClass.scheduled_at} onChange={(e) => setEditingClass({ ...editingClass, scheduled_at: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label>Duration (min)</Label>
                    <Input type="number" value={editingClass.duration_minutes} onChange={(e) => setEditingClass({ ...editingClass, duration_minutes: parseInt(e.target.value) })} />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-4">
                  <Button variant="outline" onClick={() => { setIsEditOpen(false); setEditingClass(null); }}>Cancel</Button>
                  <Button onClick={handleSaveEdit} disabled={!editingClass.title || !editingClass.scheduled_at || !editingClass.host_id}>Save Changes</Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total Classes</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-bold">{liveClasses.length}</div></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Scheduled</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-bold text-blue-600">{liveClasses.filter((c: any) => c.status === "scheduled").length}</div></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Live Now</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-bold text-green-600">{liveClasses.filter((c: any) => c.status === "live").length}</div></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Completed</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-bold text-muted-foreground">{liveClasses.filter((c: any) => c.status === "completed").length}</div></CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>All Live Classes</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>
            ) : liveClasses.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Video className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>No live classes scheduled yet</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Course</TableHead>
                    <TableHead>Host</TableHead>
                    <TableHead>Scheduled</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>Attendance</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {liveClasses.map((lc: any) => (
                    <TableRow key={lc.id}>
                      <TableCell className="font-medium">{lc.title}</TableCell>
                      <TableCell>{lc.courses?.title || "-"}</TableCell>
                      <TableCell>{lc.host?.full_name || "-"}</TableCell>
                      <TableCell>{format(new Date(lc.scheduled_at), "MMM d, yyyy h:mm a")}</TableCell>
                      <TableCell>{lc.duration_minutes} min</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="gap-1">
                          <Users className="w-3 h-3" />
                          {lc.attendeeCount}
                        </Badge>
                      </TableCell>
                      <TableCell>{getStatusBadge(lc.status)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          {lc.status === "scheduled" && (
                            <>
                              <Button size="sm" variant="outline" onClick={() => updateStatus.mutate({ id: lc.id, status: "live" })}>
                                <Play className="w-3 h-3 mr-1" />Start
                              </Button>
                              <Button size="icon" variant="ghost" onClick={() => handleEditClass(lc)}>
                                <Pencil className="w-4 h-4" />
                              </Button>
                            </>
                          )}
                          {lc.status === "live" && (
                            <>
                              <Button size="sm" variant="outline" onClick={() => handleJoinClass(lc)}>
                                <Video className="w-3 h-3 mr-1" />Join
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => updateStatus.mutate({ id: lc.id, status: "completed" })}>
                                End
                              </Button>
                            </>
                          )}
                          {lc.status !== "live" && (
                            <Button size="icon" variant="ghost" className="text-destructive" onClick={() => deleteClass.mutate(lc.id)}>
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default AdminLiveClasses;
