import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import CoAdminPageWrapper from "@/components/coadmin/CoAdminPageWrapper";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Users, BookOpen, IndianRupee, Video, Award, TrendingUp } from "lucide-react";
import { 
  RecentRegistrationsWidget, 
  PendingPaymentsWidget, 
  UpcomingLiveClassesWidget,
  QuickStatsWidget 
} from "@/components/admin/DashboardWidgets";

const CoAdminDashboard = () => {
  const { profile } = useAuth();
  const [stats, setStats] = useState({
    totalStudents: 0,
    activeCourses: 0,
    totalRevenue: 0,
    totalTeachers: 0,
    issuedCertificates: 0,
    scheduledClasses: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const [studentsRes, coursesRes, teachersRes, certsRes, classesRes] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }).in("user_id", 
          (await supabase.from("user_roles").select("user_id").eq("role", "student")).data?.map(r => r.user_id) || []
        ),
        supabase.from("courses").select("id", { count: "exact", head: true }).eq("is_active", true),
        supabase.from("profiles").select("id", { count: "exact", head: true }).in("user_id",
          (await supabase.from("user_roles").select("user_id").eq("role", "teacher")).data?.map(r => r.user_id) || []
        ),
        supabase.from("certificates").select("id", { count: "exact", head: true }).eq("status", "issued"),
        supabase.from("live_classes").select("id", { count: "exact", head: true }).eq("status", "scheduled"),
      ]);

      setStats({
        totalStudents: studentsRes.count || 0,
        activeCourses: coursesRes.count || 0,
        totalRevenue: 0,
        totalTeachers: teachersRes.count || 0,
        issuedCertificates: certsRes.count || 0,
        scheduledClasses: classesRes.count || 0,
      });
    } catch (error) {
      console.error("Error fetching stats:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const statCards = [
    { title: "Total Students", value: stats.totalStudents, icon: Users, color: "bg-blue-500/10 text-blue-500" },
    { title: "Active Courses", value: stats.activeCourses, icon: BookOpen, color: "bg-emerald-500/10 text-emerald-500" },
    { title: "Teachers", value: stats.totalTeachers, icon: Users, color: "bg-purple-500/10 text-purple-500" },
    { title: "Certificates Issued", value: stats.issuedCertificates, icon: Award, color: "bg-amber-500/10 text-amber-500" },
    { title: "Scheduled Classes", value: stats.scheduledClasses, icon: Video, color: "bg-cyan-500/10 text-cyan-500" },
  ];

  return (
    <CoAdminPageWrapper sectionKey="dashboard">
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold">Welcome, {profile?.full_name || "Co-Admin"}!</h1>
          <p className="text-muted-foreground">Here's an overview of NCTC today.</p>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin" /></div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
              {statCards.map((stat) => (
                <Card key={stat.title}>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${stat.color}`}>
                        <stat.icon className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">{stat.title}</p>
                        <p className="text-xl font-bold">{stat.value}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <RecentRegistrationsWidget />
              <PendingPaymentsWidget />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <UpcomingLiveClassesWidget />
              <QuickStatsWidget />
            </div>
          </>
        )}
      </div>
    </CoAdminPageWrapper>
  );
};

export default CoAdminDashboard;
