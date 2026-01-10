import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BookOpen, Users, Clock, Eye } from "lucide-react";

const TeacherCourses = () => {
  const { profile } = useAuth();
  const [courses, setCourses] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (profile?.id) {
      const fetchCourses = async () => {
        const { data } = await supabase.from("courses").select("*").eq("teacher_id", profile.id);
        if (data) setCourses(data);
        setIsLoading(false);
      };
      fetchCourses();
    }
  }, [profile?.id]);

  return (
    <DashboardLayout role="teacher" userName={profile?.full_name || "Teacher"}>
      <div className="space-y-6">
        <h1 className="text-2xl font-display font-bold">My Courses</h1>

        {isLoading ? (
          <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>
        ) : courses.length === 0 ? (
          <Card><CardContent className="pt-6 text-center"><BookOpen className="w-12 h-12 mx-auto text-muted-foreground mb-4" /><h3 className="font-semibold">No Courses Assigned</h3><p className="text-muted-foreground">You haven't been assigned any courses yet.</p></CardContent></Card>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {courses.map((course) => (
              <Card key={course.id} className="hover:shadow-lg transition-shadow">
                <div className="h-32 bg-gradient-to-br from-teacher-primary/20 to-teacher-secondary/10 flex items-center justify-center"><BookOpen className="w-12 h-12 text-teacher-primary/60" /></div>
                <CardHeader className="pb-2"><CardTitle className="text-lg">{course.title}</CardTitle></CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-4 line-clamp-2">{course.description}</p>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground mb-4">
                    <span className="flex items-center gap-1"><Clock className="w-4 h-4" />{course.duration_months} months</span>
                    <Badge className={course.is_active ? "bg-green-500/10 text-green-600" : "bg-red-500/10 text-red-600"}>{course.is_active ? "Active" : "Inactive"}</Badge>
                  </div>
                  <Button className="w-full"><Eye className="w-4 h-4 mr-2" />View Course</Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default TeacherCourses;
