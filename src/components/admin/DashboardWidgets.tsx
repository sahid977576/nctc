import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  UserPlus, 
  IndianRupee, 
  Video, 
  Clock, 
  ArrowRight,
  AlertCircle,
  Calendar,
  BookOpen
} from "lucide-react";
import { format, formatDistanceToNow, isAfter, isBefore, addHours } from "date-fns";
import { useNavigate } from "react-router-dom";

export const RecentRegistrationsWidget = () => {
  const navigate = useNavigate();

  const { data: recentStudents = [], isLoading } = useQuery({
    queryKey: ["recent-registrations-widget"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select(`
          id,
          full_name,
          roll_number,
          registration_number,
          avatar_url,
          created_at,
          user_id
        `)
        .order("created_at", { ascending: false })
        .limit(5);
      
      if (error) throw error;

      // Filter to only students
      const studentRoles = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "student");

      const studentUserIds = new Set(studentRoles.data?.map(r => r.user_id) || []);
      return data.filter(p => studentUserIds.has(p.user_id));
    },
  });

  return (
    <Card className="border-border/50">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <div>
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-primary" />
            Recent Registrations
          </CardTitle>
          <CardDescription className="text-xs">New students this week</CardDescription>
        </div>
        <Button variant="ghost" size="sm" onClick={() => navigate("/admin/students")}>
          View All <ArrowRight className="w-3 h-3 ml-1" />
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <div className="flex justify-center py-4">
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary" />
          </div>
        ) : recentStudents.length === 0 ? (
          <p className="text-center text-muted-foreground text-sm py-4">No recent registrations</p>
        ) : (
          recentStudents.slice(0, 4).map((student: any) => (
            <div key={student.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 transition-colors">
              <div className="flex items-center gap-3">
                <Avatar className="w-8 h-8">
                  <AvatarImage src={student.avatar_url || undefined} />
                  <AvatarFallback className="text-xs bg-primary/10">
                    {student.full_name?.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="text-sm font-medium">{student.full_name}</p>
                  <p className="text-xs text-muted-foreground font-mono">{student.roll_number || "Pending"}</p>
                </div>
              </div>
              <Badge variant="secondary" className="text-xs">
                {formatDistanceToNow(new Date(student.created_at), { addSuffix: true })}
              </Badge>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
};

export const PendingPaymentsWidget = () => {
  const navigate = useNavigate();

  const { data: pendingPayments = [], isLoading } = useQuery({
    queryKey: ["pending-payments-widget"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("enrollments")
        .select(`
          id,
          enrollment_date,
          student_id,
          courses (id, title, price, offer_price),
          profiles!enrollments_student_id_fkey (full_name, roll_number)
        `)
        .eq("status", "pending_payment")
        .order("enrollment_date", { ascending: false })
        .limit(5);
      
      if (error) throw error;
      return data;
    },
  });

  const totalPending = pendingPayments.reduce((sum: number, p: any) => {
    const price = p.courses?.offer_price || p.courses?.price || 0;
    return sum + Number(price);
  }, 0);

  return (
    <Card className="border-border/50 border-l-4 border-l-warning">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <div>
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-warning" />
            Pending Payments
          </CardTitle>
          <CardDescription className="text-xs">
            {pendingPayments.length} pending • ₹{totalPending.toLocaleString()} total
          </CardDescription>
        </div>
        <Button variant="ghost" size="sm" onClick={() => navigate("/admin/payments")}>
          View All <ArrowRight className="w-3 h-3 ml-1" />
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <div className="flex justify-center py-4">
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary" />
          </div>
        ) : pendingPayments.length === 0 ? (
          <p className="text-center text-muted-foreground text-sm py-4">No pending payments 🎉</p>
        ) : (
          pendingPayments.slice(0, 4).map((payment: any) => (
            <div key={payment.id} className="flex items-center justify-between p-2 rounded-lg bg-warning/5 hover:bg-warning/10 transition-colors">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-warning/20 flex items-center justify-center">
                  <IndianRupee className="w-4 h-4 text-warning" />
                </div>
                <div>
                  <p className="text-sm font-medium">{payment.profiles?.full_name}</p>
                  <p className="text-xs text-muted-foreground">{payment.courses?.title}</p>
                </div>
              </div>
              <span className="text-sm font-semibold text-warning">
                ₹{(payment.courses?.offer_price || payment.courses?.price || 0).toLocaleString()}
              </span>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
};

export const UpcomingLiveClassesWidget = () => {
  const navigate = useNavigate();

  const { data: upcomingClasses = [], isLoading } = useQuery({
    queryKey: ["upcoming-live-classes-widget"],
    queryFn: async () => {
      const now = new Date().toISOString();
      const { data, error } = await supabase
        .from("live_classes")
        .select(`
          id,
          title,
          scheduled_at,
          duration_minutes,
          status,
          host_id,
          courses (title)
        `)
        .gte("scheduled_at", now)
        .eq("status", "scheduled")
        .order("scheduled_at", { ascending: true })
        .limit(5);
      
      if (error) throw error;
      return data;
    },
  });

  const getTimeStatus = (scheduledAt: string) => {
    const now = new Date();
    const scheduled = new Date(scheduledAt);
    const hoursUntil = (scheduled.getTime() - now.getTime()) / (1000 * 60 * 60);
    
    if (hoursUntil <= 1) {
      return { label: "Starting soon", color: "bg-destructive/10 text-destructive" };
    } else if (hoursUntil <= 24) {
      return { label: "Today", color: "bg-warning/10 text-warning" };
    } else {
      return { label: format(scheduled, "MMM d"), color: "bg-muted text-muted-foreground" };
    }
  };

  return (
    <Card className="border-border/50">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <div>
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Video className="w-4 h-4 text-cyan-500" />
            Upcoming Live Classes
          </CardTitle>
          <CardDescription className="text-xs">{upcomingClasses.length} scheduled</CardDescription>
        </div>
        <Button variant="ghost" size="sm" onClick={() => navigate("/admin/live-classes")}>
          View All <ArrowRight className="w-3 h-3 ml-1" />
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <div className="flex justify-center py-4">
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary" />
          </div>
        ) : upcomingClasses.length === 0 ? (
          <p className="text-center text-muted-foreground text-sm py-4">No upcoming classes</p>
        ) : (
          upcomingClasses.slice(0, 4).map((liveClass: any) => {
            const timeStatus = getTimeStatus(liveClass.scheduled_at);
            return (
              <div key={liveClass.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-cyan-500/20 flex items-center justify-center">
                    <Calendar className="w-4 h-4 text-cyan-500" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">{liveClass.title}</p>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      {format(new Date(liveClass.scheduled_at), "h:mm a")}
                      <span>•</span>
                      {liveClass.duration_minutes} min
                    </div>
                  </div>
                </div>
                <Badge className={timeStatus.color}>
                  {timeStatus.label}
                </Badge>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
};

export const QuickStatsWidget = () => {
  const { data: stats, isLoading } = useQuery({
    queryKey: ["quick-stats-widget"],
    queryFn: async () => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      // Today's new students
      const { count: todayStudents } = await supabase
        .from("profiles")
        .select("*", { count: "exact", head: true })
        .gte("created_at", today.toISOString());

      // Today's payments
      const { data: todayPayments } = await supabase
        .from("payments")
        .select("amount")
        .eq("status", "success")
        .gte("payment_date", today.toISOString());

      const todayRevenue = todayPayments?.reduce((sum, p) => sum + Number(p.amount), 0) || 0;

      // Active live class right now
      const now = new Date();
      const { count: activeClasses } = await supabase
        .from("live_classes")
        .select("*", { count: "exact", head: true })
        .eq("status", "live");

      return {
        todayStudents: todayStudents || 0,
        todayRevenue,
        activeClasses: activeClasses || 0,
      };
    },
  });

  if (isLoading) {
    return null;
  }

  return (
    <div className="grid grid-cols-3 gap-4">
      <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
        <CardContent className="pt-4 pb-4">
          <div className="text-center">
            <p className="text-2xl font-bold">{stats?.todayStudents || 0}</p>
            <p className="text-xs text-muted-foreground">Today's Registrations</p>
          </div>
        </CardContent>
      </Card>
      <Card className="bg-gradient-to-br from-success/10 to-success/5 border-success/20">
        <CardContent className="pt-4 pb-4">
          <div className="text-center">
            <p className="text-2xl font-bold">₹{(stats?.todayRevenue || 0).toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">Today's Revenue</p>
          </div>
        </CardContent>
      </Card>
      <Card className="bg-gradient-to-br from-cyan-500/10 to-cyan-500/5 border-cyan-500/20">
        <CardContent className="pt-4 pb-4">
          <div className="text-center">
            <p className="text-2xl font-bold">{stats?.activeClasses || 0}</p>
            <p className="text-xs text-muted-foreground">Live Now</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
