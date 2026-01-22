import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { useAuth } from "@/hooks/useAuth";
import { PerformanceAnalytics } from "@/components/student/PerformanceAnalytics";
import { DailyAssignment } from "@/components/student/DailyAssignment";
import { Loader2 } from "lucide-react";

const StudentAnalytics = () => {
  const { profile, role, isLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoading && role !== "student") {
      navigate("/login");
    }
  }, [role, isLoading, navigate]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!profile?.id) return null;

  return (
    <DashboardLayout
      role="student"
      userName={profile?.full_name || "Student"}
      userSubtitle={profile?.roll_number || "Student"}
    >
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold mb-2">Performance Analytics</h1>
          <p className="text-muted-foreground">Track your learning progress and daily assignments</p>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Daily Assignment */}
          <div className="lg:col-span-1">
            <DailyAssignment studentId={profile.id} />
          </div>

          {/* Analytics */}
          <div className="lg:col-span-2">
            <PerformanceAnalytics studentId={profile.id} />
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default StudentAnalytics;
