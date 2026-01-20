import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSearchParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Video, Calendar, Clock, BarChart3 } from "lucide-react";
import { format, isAfter, addMinutes } from "date-fns";
import LiveClassRoom from "@/components/live-class/LiveClassRoom";

const StudentLiveClasses = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeClass, setActiveClass] = useState<any>(null);

  // Get student's enrolled course IDs
  const { data: enrolledCourseIds, isLoading: enrollmentsLoading } = useQuery({
    queryKey: ["student-enrolled-courses", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return [];
      const { data } = await supabase
        .from("enrollments")
        .select("course_id")
        .eq("student_id", profile.id)
        .in("status", ["active", "completed"]);
      return data?.map(e => e.course_id) || [];
    },
    enabled: !!profile?.id,
  });

  // Get live classes - show ALL scheduled/live classes (enrolled courses + public)
  const { data: liveClasses = [], isLoading: classesLoading } = useQuery({
    queryKey: ["student-live-classes", enrolledCourseIds],
    queryFn: async () => {
      const courseIds = enrolledCourseIds || [];
      
      // Build query to get classes for enrolled courses OR public classes (no course linked)
      let query = supabase
        .from("live_classes")
        .select("*, courses(title), host:host_id(full_name)")
        .in("status", ["scheduled", "live"])
        .order("scheduled_at", { ascending: true });
      
      if (courseIds.length > 0) {
        // Get classes for enrolled courses OR public classes
        query = query.or(`course_id.in.(${courseIds.join(",")}),course_id.is.null`);
      } else {
        // No enrollments - show only public classes
        query = query.is("course_id", null);
      }
      
      const { data } = await query;
      return data || [];
    },
    enabled: !!profile?.id && !enrollmentsLoading,
  });

  const isLoading = enrollmentsLoading || classesLoading;

  const recordAttendance = useMutation({
    mutationFn: async (liveClassId: string) => {
      const { error } = await supabase.from("live_class_attendees").upsert({
        live_class_id: liveClassId,
        student_id: profile?.id,
        joined_at: new Date().toISOString(),
      }, { onConflict: "live_class_id,student_id" });
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["student-live-classes"] });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  // Handle auto-join from email link
  useEffect(() => {
    const joinClassId = searchParams.get("join");
    if (joinClassId && liveClasses.length > 0 && profile?.id) {
      const classToJoin = liveClasses.find((lc: any) => lc.id === joinClassId);
      if (classToJoin) {
        // Clear the search param
        setSearchParams({});
        // Auto-join the class
        handleJoinClass(classToJoin);
      }
    }
  }, [searchParams, liveClasses, profile?.id]);

  const handleJoinClass = (lc: any) => {
    // Record attendance
    recordAttendance.mutate(lc.id);
    // Open the live class room
    setActiveClass(lc);
    toast({ title: "✅ Attendance recorded", description: "Joining class..." });
  };

  const handleLeaveClass = () => {
    setActiveClass(null);
  };

  const getStatusBadge = (liveClass: any) => {
    if (liveClass.status === "live") {
      return <Badge className="bg-green-500 animate-pulse">🔴 Live Now</Badge>;
    }
    
    const scheduledTime = new Date(liveClass.scheduled_at);
    const now = new Date();
    const timeDiff = scheduledTime.getTime() - now.getTime();
    const hoursDiff = timeDiff / (1000 * 60 * 60);
    
    if (hoursDiff < 1 && hoursDiff > 0) {
      return <Badge className="bg-yellow-500">Starting Soon</Badge>;
    }
    
    return <Badge variant="outline">Scheduled</Badge>;
  };

  const canJoin = (liveClass: any) => {
    if (liveClass.status === "live") return true;
    
    const scheduledTime = new Date(liveClass.scheduled_at);
    const now = new Date();
    const startWindow = addMinutes(scheduledTime, -10); // Can join 10 min before
    
    return isAfter(now, startWindow);
  };

  // If viewing an active class, show the live room
  if (activeClass) {
    return (
      <DashboardLayout role="student" userName={profile?.full_name || "Student"}>
        <LiveClassRoom
          liveClass={activeClass}
          userName={profile?.full_name || "Student"}
          userEmail={profile?.email || undefined}
          userId={profile?.id}
          isHost={false}
          onLeave={handleLeaveClass}
        />
      </DashboardLayout>
    );
  }

  const upcomingClasses = liveClasses.filter((lc: any) => lc.status === "scheduled");
  const liveNowClasses = liveClasses.filter((lc: any) => lc.status === "live");

  return (
    <DashboardLayout role="student" userName={profile?.full_name || "Student"}>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Live Classes</h1>
            <p className="text-muted-foreground">Join live video sessions with your teachers</p>
          </div>
          <Button variant="outline" onClick={() => navigate("/student/attendance")}>
            <BarChart3 className="w-4 h-4 mr-2" />
            View Attendance
          </Button>
        </div>

        {/* Live Now Section */}
        {liveNowClasses.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
              Live Now
            </h2>
            <div className="grid gap-4">
              {liveNowClasses.map((lc: any) => (
                <Card key={lc.id} className="border-green-500/50 bg-green-500/5">
                  <CardContent className="flex items-center justify-between p-6">
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 rounded-xl bg-green-500/20 flex items-center justify-center">
                        <Video className="w-7 h-7 text-green-600" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-lg">{lc.title}</h3>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <span>By {lc.host?.full_name || "Teacher"}</span>
                          {lc.courses?.title && <span>• {lc.courses.title}</span>}
                          <span>{lc.duration_minutes} min</span>
                        </div>
                      </div>
                    </div>
                    <Button size="lg" onClick={() => handleJoinClass(lc)} className="bg-green-600 hover:bg-green-700">
                      <Video className="w-4 h-4 mr-2" />
                      Join Now
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* Upcoming Classes */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Upcoming Classes</h2>
          {isLoading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : upcomingClasses.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Video className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">No Upcoming Classes</h3>
                <p className="text-muted-foreground">Check back later for scheduled live sessions</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {upcomingClasses.map((lc: any) => (
                <Card key={lc.id}>
                  <CardContent className="flex items-center justify-between p-6">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                        <Video className="w-6 h-6 text-primary" />
                      </div>
                      <div>
                        <h3 className="font-semibold">{lc.title}</h3>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {format(new Date(lc.scheduled_at), "MMM d, yyyy")}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {format(new Date(lc.scheduled_at), "h:mm a")}
                          </span>
                          <span>{lc.duration_minutes} min</span>
                          {lc.courses?.title && <span>• {lc.courses.title}</span>}
                        </div>
                        {lc.description && <p className="text-sm text-muted-foreground mt-1">{lc.description}</p>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {getStatusBadge(lc)}
                      {canJoin(lc) ? (
                        <Button onClick={() => handleJoinClass(lc)}>
                          <Video className="w-4 h-4 mr-2" />
                          Join
                        </Button>
                      ) : (
                        <Button variant="outline" disabled>
                          <Clock className="w-4 h-4 mr-2" />
                          Waiting...
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default StudentLiveClasses;
