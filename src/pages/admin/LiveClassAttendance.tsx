import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Users, Calendar, Clock, Video, Search, Download, Eye, CheckCircle, XCircle } from "lucide-react";
import { format, differenceInMinutes } from "date-fns";

const LiveClassAttendance = () => {
  const { profile, role } = useAuth();
  const [selectedClass, setSelectedClass] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");

  // Fetch live classes based on role
  const { data: liveClasses = [], isLoading: classesLoading } = useQuery({
    queryKey: ["attendance-live-classes", profile?.id, role],
    queryFn: async () => {
      if (!profile?.id) return [];
      
      let query = supabase
        .from("live_classes")
        .select("*, courses(title)")
        .order("scheduled_at", { ascending: false });
      
      // Teachers only see their own classes
      if (role === "teacher") {
        query = query.eq("host_id", profile.id);
      }
      
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.id,
  });

  // Fetch attendance for selected class - using manual join to avoid RLS issues
  const { data: attendanceData = [], isLoading: attendanceLoading } = useQuery({
    queryKey: ["class-attendance", selectedClass?.id],
    queryFn: async () => {
      if (!selectedClass?.id) return [];
      
      // First fetch attendance records
      const { data: attendees, error: attendeesError } = await supabase
        .from("live_class_attendees")
        .select("*")
        .eq("live_class_id", selectedClass.id)
        .order("joined_at", { ascending: true });
      
      if (attendeesError) throw attendeesError;
      if (!attendees || attendees.length === 0) return [];
      
      // Then fetch student profiles separately
      const studentIds = attendees.map(a => a.student_id);
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id, full_name, email, roll_number, avatar_url")
        .in("id", studentIds);
      
      if (profilesError) throw profilesError;
      
      // Merge the data
      const profileMap = new Map((profiles || []).map(p => [p.id, p]));
      return attendees.map(a => ({
        ...a,
        student: profileMap.get(a.student_id) || null
      }));
    },
    enabled: !!selectedClass?.id,
  });

  // Get attendance summary for each class
  const { data: attendanceSummary = {} } = useQuery({
    queryKey: ["attendance-summary", liveClasses.map((c: any) => c.id)],
    queryFn: async () => {
      if (liveClasses.length === 0) return {};
      
      const classIds = liveClasses.map((c: any) => c.id);
      const { data, error } = await supabase
        .from("live_class_attendees")
        .select("live_class_id")
        .in("live_class_id", classIds);
      
      if (error) throw error;
      
      const summary: Record<string, number> = {};
      (data || []).forEach((a: any) => {
        summary[a.live_class_id] = (summary[a.live_class_id] || 0) + 1;
      });
      return summary;
    },
    enabled: liveClasses.length > 0,
  });

  const filteredClasses = liveClasses.filter((lc: any) => {
    const matchesSearch = lc.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = filterStatus === "all" || lc.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "live": return <Badge className="bg-primary">Live Now</Badge>;
      case "completed": return <Badge variant="secondary">Completed</Badge>;
      case "cancelled": return <Badge variant="destructive">Cancelled</Badge>;
      default: return <Badge variant="outline">Scheduled</Badge>;
    }
  };

  const calculateDuration = (joinedAt: string, leftAt: string | null) => {
    if (!leftAt) return "Still in session";
    const minutes = differenceInMinutes(new Date(leftAt), new Date(joinedAt));
    if (minutes < 1) return "< 1 min";
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const remainingMins = minutes % 60;
    return `${hours}h ${remainingMins}m`;
  };

  const exportAttendance = () => {
    if (!selectedClass || attendanceData.length === 0) return;
    
    const csvContent = [
      ["Student Name", "Roll Number", "Email", "Joined At", "Left At", "Duration"].join(","),
      ...attendanceData.map((a: any) => [
        a.student?.full_name || "Unknown",
        a.student?.roll_number || "-",
        a.student?.email || "-",
        a.joined_at ? format(new Date(a.joined_at), "yyyy-MM-dd HH:mm:ss") : "-",
        a.left_at ? format(new Date(a.left_at), "yyyy-MM-dd HH:mm:ss") : "Still in session",
        calculateDuration(a.joined_at, a.left_at),
      ].join(","))
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-${selectedClass.title.replace(/\s+/g, "-")}-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const dashboardRole = role === "admin" ? "admin" : "teacher";

  return (
    <DashboardLayout role={dashboardRole} userName={profile?.full_name || "User"}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Live Class Attendance</h1>
          <p className="text-muted-foreground">View and export attendance reports for live classes</p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total Classes</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{liveClasses.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Completed</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-muted-foreground">
                {liveClasses.filter((c: any) => c.status === "completed").length}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total Attendance</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">
                {Object.values(attendanceSummary).reduce((a: number, b: any) => a + b, 0)}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Avg. per Class</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {liveClasses.length > 0 
                  ? Math.round(Object.values(attendanceSummary).reduce((a: number, b: any) => a + b, 0) / liveClasses.length)
                  : 0}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card>
          <CardHeader>
            <CardTitle>Live Classes</CardTitle>
            <CardDescription>Select a class to view detailed attendance</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col md:flex-row gap-4 mb-6">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input 
                  placeholder="Search classes..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="scheduled">Scheduled</SelectItem>
                  <SelectItem value="live">Live</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {classesLoading ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
              </div>
            ) : filteredClasses.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Video className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>No live classes found</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Class</TableHead>
                    <TableHead>Course</TableHead>
                    <TableHead>Date & Time</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>Attendance</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredClasses.map((lc: any) => (
                    <TableRow key={lc.id}>
                      <TableCell className="font-medium">{lc.title}</TableCell>
                      <TableCell>{lc.courses?.title || "-"}</TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {format(new Date(lc.scheduled_at), "MMM d, yyyy")}
                          </span>
                          <span className="text-muted-foreground text-xs flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {format(new Date(lc.scheduled_at), "h:mm a")}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>{lc.duration_minutes} min</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="gap-1">
                          <Users className="w-3 h-3" />
                          {attendanceSummary[lc.id] || 0}
                        </Badge>
                      </TableCell>
                      <TableCell>{getStatusBadge(lc.status)}</TableCell>
                      <TableCell className="text-right">
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => setSelectedClass(lc)}
                        >
                          <Eye className="w-3 h-3 mr-1" />
                          View
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Attendance Details Dialog */}
        <Dialog open={!!selectedClass} onOpenChange={(open) => !open && setSelectedClass(null)}>
          <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Video className="w-5 h-5" />
                Attendance: {selectedClass?.title}
              </DialogTitle>
            </DialogHeader>
            
            <div className="space-y-4">
              {/* Class Info */}
              <div className="flex flex-wrap gap-4 p-4 bg-muted/50 rounded-lg">
                <Badge variant="outline" className="flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {selectedClass && format(new Date(selectedClass.scheduled_at), "MMM d, yyyy h:mm a")}
                </Badge>
                <Badge variant="outline" className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {selectedClass?.duration_minutes} min
                </Badge>
                <Badge variant="outline" className="flex items-center gap-1">
                  <Users className="w-3 h-3" />
                  {attendanceData.length} attendees
                </Badge>
                {selectedClass && getStatusBadge(selectedClass.status)}
              </div>

              {/* Export Button */}
              <div className="flex justify-end">
                <Button variant="outline" onClick={exportAttendance} disabled={attendanceData.length === 0}>
                  <Download className="w-4 h-4 mr-2" />
                  Export CSV
                </Button>
              </div>

              {/* Attendance Table */}
              {attendanceLoading ? (
                <div className="flex justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                </div>
              ) : attendanceData.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>No attendance recorded for this class</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Roll Number</TableHead>
                      <TableHead>Joined At</TableHead>
                      <TableHead>Left At</TableHead>
                      <TableHead>Duration</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {attendanceData.map((a: any) => (
                      <TableRow key={a.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-medium">
                              {a.student?.full_name?.charAt(0) || "?"}
                            </div>
                            <div>
                              <p className="font-medium">{a.student?.full_name || "Unknown"}</p>
                              <p className="text-xs text-muted-foreground">{a.student?.email || "-"}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>{a.student?.roll_number || "-"}</TableCell>
                        <TableCell>
                          {a.joined_at ? format(new Date(a.joined_at), "h:mm:ss a") : "-"}
                        </TableCell>
                        <TableCell>
                          {a.left_at ? format(new Date(a.left_at), "h:mm:ss a") : "-"}
                        </TableCell>
                        <TableCell>{calculateDuration(a.joined_at, a.left_at)}</TableCell>
                        <TableCell>
                          {a.left_at ? (
                            <Badge variant="secondary" className="flex items-center gap-1 w-fit">
                              <CheckCircle className="w-3 h-3" />
                              Completed
                            </Badge>
                          ) : (
                            <Badge className="bg-primary flex items-center gap-1 w-fit">
                              <Users className="w-3 h-3" />
                              Active
                            </Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
};

export default LiveClassAttendance;
