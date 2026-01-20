import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Video, Plus, Calendar, Clock, Users, Trash2, Play, ExternalLink } from "lucide-react";
import { format } from "date-fns";

const TeacherLiveClasses = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    course_id: "",
    scheduled_at: "",
    duration_minutes: 60,
    meeting_url: "",
  });

  const { data: courses = [] } = useQuery({
    queryKey: ["teacher-courses-for-live", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return [];
      const { data } = await supabase.from("courses").select("id, title").eq("teacher_id", profile.id);
      return data || [];
    },
    enabled: !!profile?.id,
  });

  const { data: liveClasses = [], isLoading } = useQuery({
    queryKey: ["teacher-live-classes", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return [];
      const { data, error } = await supabase
        .from("live_classes")
        .select("*, courses(title)")
        .eq("host_id", profile.id)
        .order("scheduled_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.id,
  });

  const createClass = useMutation({
    mutationFn: async () => {
      const { data: classData, error } = await supabase.from("live_classes").insert({
        ...form,
        host_id: profile?.id,
        course_id: form.course_id || null,
      }).select().single();
      if (error) throw error;
      return classData;
    },
    onSuccess: async (classData) => {
      queryClient.invalidateQueries({ queryKey: ["teacher-live-classes"] });
      setIsOpen(false);
      setForm({ title: "", description: "", course_id: "", scheduled_at: "", duration_minutes: 60, meeting_url: "" });
      toast({ title: "Live class scheduled!" });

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
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teacher-live-classes"] });
      toast({ title: "Status updated!" });
    },
  });

  const deleteClass = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("live_classes").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teacher-live-classes"] });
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

  return (
    <DashboardLayout role="teacher" userName={profile?.full_name || "Teacher"}>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold">My Live Classes</h1>
            <p className="text-muted-foreground">Schedule and manage your live video sessions</p>
          </div>
          <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="w-4 h-4 mr-2" />Schedule Class</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Schedule Live Class</DialogTitle>
                <DialogDescription>Create a new live video session for your students</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label>Title *</Label>
                  <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g., Weekly Q&A Session" />
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What topics will you cover?" />
                </div>
                <div className="space-y-2">
                  <Label>Course</Label>
                  <Select value={form.course_id} onValueChange={(v) => setForm({ ...form, course_id: v })}>
                    <SelectTrigger><SelectValue placeholder="Select course" /></SelectTrigger>
                    <SelectContent>
                      {courses.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>)}
                    </SelectContent>
                  </Select>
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
                <div className="space-y-2">
                  <Label>Meeting URL *</Label>
                  <Input value={form.meeting_url} onChange={(e) => setForm({ ...form, meeting_url: e.target.value })} placeholder="Paste your Zoom/Google Meet link" />
                  <p className="text-xs text-muted-foreground">Create a meeting on Zoom, Google Meet, or similar and paste the link here</p>
                </div>
                <div className="flex justify-end gap-2 pt-4">
                  <Button variant="outline" onClick={() => setIsOpen(false)}>Cancel</Button>
                  <Button onClick={() => createClass.mutate()} disabled={!form.title || !form.scheduled_at || !form.meeting_url}>Schedule</Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
            <CardContent><div className="text-2xl font-bold text-gray-600">{liveClasses.filter((c: any) => c.status === "completed").length}</div></CardContent>
          </Card>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>
        ) : liveClasses.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Video className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">No Live Classes</h3>
              <p className="text-muted-foreground mb-4">Schedule your first live session for your students</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {liveClasses.map((lc: any) => (
              <Card key={lc.id}>
                <CardContent className="flex items-center justify-between p-6">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Video className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-semibold">{lc.title}</h3>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{format(new Date(lc.scheduled_at), "MMM d, yyyy")}</span>
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{format(new Date(lc.scheduled_at), "h:mm a")}</span>
                        <span>{lc.duration_minutes} min</span>
                        {lc.courses?.title && <span>• {lc.courses.title}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {getStatusBadge(lc.status)}
                    {lc.status === "scheduled" && (
                      <Button size="sm" onClick={() => updateStatus.mutate({ id: lc.id, status: "live" })}>
                        <Play className="w-3 h-3 mr-1" />Go Live
                      </Button>
                    )}
                    {lc.status === "live" && (
                      <>
                        <Button size="sm" asChild>
                          <a href={lc.meeting_url} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="w-3 h-3 mr-1" />Join
                          </a>
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => updateStatus.mutate({ id: lc.id, status: "completed" })}>
                          End Class
                        </Button>
                      </>
                    )}
                    <Button size="icon" variant="ghost" className="text-destructive" onClick={() => deleteClass.mutate(lc.id)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default TeacherLiveClasses;