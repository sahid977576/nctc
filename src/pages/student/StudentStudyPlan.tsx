import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { AIPersonalizedStudyPlan } from "@/components/ai/AIPersonalizedStudyPlan";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BookOpen } from "lucide-react";

export default function StudentStudyPlan() {
  const { user } = useAuth();
  const [selectedCourse, setSelectedCourse] = useState<string>("all");

  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ["student-profile-for-plan", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name")
        .eq("user_id", user?.id)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  const { data: enrollments, isLoading: enrollmentsLoading } = useQuery({
    queryKey: ["student-enrollments-for-plan", profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("enrollments")
        .select(`
          id,
          course_id,
          courses!enrollments_course_id_fkey (
            id,
            title
          )
        `)
        .eq("student_id", profile?.id)
        .eq("status", "active");

      if (error) throw error;
      return data;
    },
    enabled: !!profile?.id,
  });

  const userName = profile?.full_name || "Student";

  if (profileLoading || enrollmentsLoading) {
    return (
      <DashboardLayout role="student" userName={userName}>
        <div className="space-y-6">
          <Skeleton className="h-12 w-64" />
          <Skeleton className="h-96" />
        </div>
      </DashboardLayout>
    );
  }

  if (!profile) {
    return (
      <DashboardLayout role="student" userName="Student">
        <Card>
          <CardHeader>
            <CardTitle>Profile Not Found</CardTitle>
            <CardDescription>Please complete your profile setup first.</CardDescription>
          </CardHeader>
        </Card>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="student" userName={userName}>
      <div className="space-y-6">
        {/* Course Filter */}
        {enrollments && enrollments.length > 0 && (
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-muted-foreground" />
              <span className="text-sm font-medium">Filter by Course:</span>
            </div>
            <Select value={selectedCourse} onValueChange={setSelectedCourse}>
              <SelectTrigger className="w-64">
                <SelectValue placeholder="All Courses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Courses</SelectItem>
                {enrollments.map((enrollment) => (
                  <SelectItem 
                    key={enrollment.course_id} 
                    value={enrollment.course_id}
                  >
                    {(enrollment.courses as any)?.title || "Unknown Course"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Study Plan Component */}
        <AIPersonalizedStudyPlan 
          studentId={profile.id} 
          courseId={selectedCourse !== "all" ? selectedCourse : undefined}
        />
      </div>
    </DashboardLayout>
  );
}
