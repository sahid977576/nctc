import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BookOpen, Users, Clock, Eye, Layers } from "lucide-react";

interface Course {
  id: string;
  title: string;
  description: string;
  duration_months: number;
  is_active: boolean;
  price: number;
  offer_price: number | null;
}

const TeacherCourses = () => {
  const { profile } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [enrollmentCounts, setEnrollmentCounts] = useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (profile?.id) {
      fetchCourses();
    }
  }, [profile?.id]);

  const fetchCourses = async () => {
    try {
      const { data, error } = await supabase
        .from("courses")
        .select("*")
        .eq("teacher_id", profile!.id);
      
      if (error) {
        console.error("Error fetching courses:", error);
        setIsLoading(false);
        return;
      }

      if (data) {
        setCourses(data);
        
        // Fetch enrollment counts for each course
        const counts: Record<string, number> = {};
        for (const course of data) {
          const { count, error: countError } = await supabase
            .from("enrollments")
            .select("*", { count: "exact", head: true })
            .eq("course_id", course.id)
            .eq("status", "active");
          
          if (countError) {
            console.error("Error fetching enrollment count:", countError);
          }
          counts[course.id] = count || 0;
        }
        setEnrollmentCounts(counts);
      }
    } catch (err) {
      console.error("Error in fetchCourses:", err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <DashboardLayout role="teacher" userName={profile?.full_name || "Teacher"}>
      <div className="space-y-6">
        <h1 className="text-2xl font-display font-bold">My Courses</h1>

        {isLoading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </div>
        ) : courses.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-center">
              <BookOpen className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="font-semibold">No Courses Assigned</h3>
              <p className="text-muted-foreground">You haven't been assigned any courses yet.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {courses.map((course) => (
              <Card key={course.id} className="hover:shadow-lg transition-shadow">
                <div className="h-32 bg-gradient-to-br from-teacher-primary/20 to-teacher-secondary/10 flex items-center justify-center">
                  <BookOpen className="w-12 h-12 text-teacher-primary/60" />
                </div>
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg">{course.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-4 line-clamp-2">{course.description}</p>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground mb-4">
                    <span className="flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      {course.duration_months} months
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="w-4 h-4" />
                      {enrollmentCounts[course.id] || 0} students
                    </span>
                    <Badge className={course.is_active ? "bg-green-500/10 text-green-600" : "bg-red-500/10 text-red-600"}>
                      {course.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="outline" asChild>
                      <Link to={`/teacher/modules`}>
                        <Layers className="w-4 h-4 mr-2" />
                        Modules
                      </Link>
                    </Button>
                    <Button asChild>
                      <Link to={`/teacher/courses/${course.id}`}>
                        <Eye className="w-4 h-4 mr-2" />
                        View
                      </Link>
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

export default TeacherCourses;