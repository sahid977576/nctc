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
import { Video, Plus, Calendar, Clock, Trash2, Play, Users } from "lucide-react";
import { format } from "date-fns";
import LiveClassRoom from "@/components/live-class/LiveClassRoom";
import { generateSecureRoomName } from "@/components/live-class/JitsiMeeting";

const TeacherLiveClasses = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [activeClass, setActiveClass] = useState<any>(null);
  const [form, setForm] = useState({
    title: "",
    description: "",
    course_id: "",
    scheduled_at: "",
    duration_minutes: 60,
  });

  const { data: courses = [], isLoading: coursesLoading } = useQuery({
    queryKey: ["teacher-courses-for-live", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return [];
      const { data } = await supabase.from("courses").select("id, title").eq("teacher_id", profile.id);
      return data || [];
    },
    enabled: !!profile?.id,
  });

  // Get course IDs for the teacher - only use when courses have loaded
  const teacherCourseIds = courses.map((c: any) => c.id);

  const { data: liveClasses = [], isLoading: classesLoading } = useQuery({
    queryKey: ["teacher-live-classes", profile?.id, teacherCourseIds],
    queryFn: async () => {
      if (!profile?.id) return [];
      
      // Build query - get classes where teacher is host OR course belongs to teacher
      let query = supabase
        .from("live_classes")
        .select("*, courses(title), host:host_id(full_name)")
        .order("scheduled_at", { ascending: false });
      
      if (teacherCourseIds.length > 0) {
        // Get classes hosted by teacher OR linked to their courses
        query = query.or(`host_id.eq.${profile.id},course_id.in.(${teacherCourseIds.join(",")})`);
      } else {
        // No courses, only get classes hosted by teacher
        query = query.eq("host_id", profile.id);
      }
      
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    // CRITICAL: Wait for courses to load before fetching live classes
    enabled: !!profile?.id && !coursesLoading,
  });

  const isLoading = coursesLoading || classesLoading;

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
        host_id: profile?.id,
        meeting_url: jitsiRoomName, // Store the Jitsi room name
      }).select().single();
      if (error) throw error;
      return classData;
    },
    onSuccess: async (classData) => {
      queryClient.invalidateQueries({ queryKey: ["teacher-live-classes"] });
      setIsOpen(false);
      setForm({ title: "", description: "", course_id: "", scheduled_at: "", duration_minutes: 60 });
      toast({ title: "Live class scheduled!", description: "An in-built video room has been created automatically." });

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
      queryClient.invalidateQueries({ queryKey: ["teacher-live-classes"] });
      if (status === "live") {
        // Find the class and open it
        const liveClass = liveClasses.find((lc: any) => lc.id === id);
        if (liveClass) {
          setActiveClass({ ...liveClass, status: "live" });
        }
        toast({ title: "Class is now live!", description: "Students can now join the session." });
      } else {
        toast({ title: "Class ended" });
      }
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

  const handleStartClass = (lc: any) => {
    updateStatus.mutate({ id: lc.id, status: "live" });
  };

  const handleJoinLiveClass = (lc: any) => {
    setActiveClass(lc);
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
      <DashboardLayout role="teacher" userName={profile?.full_name || "Teacher"}>
        <LiveClassRoom
          liveClass={activeClass}
          userName={profile?.full_name || "Teacher"}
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
    <DashboardLayout role="teacher" userName={profile?.full_name || "Teacher"}>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold">My Live Classes</h1>
            <p className="text-muted-foreground">Schedule and host live video sessions directly in the app</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" asChild>
              <a href="/teacher/live-classes/attendance">
                <Users className="w-4 h-4 mr-2" />Attendance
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
            <CardContent><div className="text-2xl font-bold text-muted-foreground">{liveClasses.filter((c: any) => c.status === "completed").length}</div></CardContent>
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
              <Card key={lc.id} className={lc.status === "live" ? "border-green-500/50 bg-green-500/5" : ""}>
                <CardContent className="flex items-center justify-between p-6">
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${lc.status === "live" ? "bg-green-500/20" : "bg-primary/10"}`}>
                      <Video className={`w-6 h-6 ${lc.status === "live" ? "text-green-600" : "text-primary"}`} />
                    </div>
                    <div>
                      <h3 className="font-semibold">{lc.title}</h3>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{format(new Date(lc.scheduled_at), "MMM d, yyyy")}</span>
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{format(new Date(lc.scheduled_at), "h:mm a")}</span>
                        <span>{lc.duration_minutes} min</span>
                        {lc.courses?.title && <span>• {lc.courses.title}</span>}
                      </div>
                      {lc.status === "live" && (
                        <p className="text-sm text-green-600 mt-1">Class is currently in session</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {getStatusBadge(lc.status)}
                    {lc.status === "scheduled" && (
                      <Button size="sm" onClick={() => handleStartClass(lc)}>
                        <Play className="w-3 h-3 mr-1" />Go Live
                      </Button>
                    )}
                    {lc.status === "live" && (
                      <>
                        <Button size="sm" onClick={() => handleJoinLiveClass(lc)}>
                          <Video className="w-3 h-3 mr-1" />Enter Class
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => updateStatus.mutate({ id: lc.id, status: "completed" })}>
                          End Class
                        </Button>
                      </>
                    )}
                    {lc.status !== "live" && (
                      <Button size="icon" variant="ghost" className="text-destructive" onClick={() => deleteClass.mutate(lc.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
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
