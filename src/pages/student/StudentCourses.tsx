import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { BookOpen, Clock, CheckCircle, PlayCircle, Award, Calendar, Loader2 } from "lucide-react";
interface Enrollment {
  id: string;
  status: string;
  enrollment_date: string;
  course: {
    id: string;
    title: string;
    description: string;
    duration_months: number;
    price: number;
  };
}

interface Course {
  id: string;
  title: string;
  description: string;
  duration_months: number;
  price: number;
}

const StudentCourses = () => {
  const { profile, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [availableCourses, setAvailableCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [enrollingCourseId, setEnrollingCourseId] = useState<string | null>(null);

  useEffect(() => {
    if (profile?.id) {
      fetchData();
    }
  }, [profile?.id]);

  const fetchData = async () => {
    try {
      // Fetch enrollments with course details
      const { data: enrollmentData } = await supabase
        .from("enrollments")
        .select(`
          id,
          status,
          enrollment_date,
          course:courses (id, title, description, duration_months, price)
        `)
        .eq("student_id", profile!.id);

      if (enrollmentData) {
        setEnrollments(enrollmentData as unknown as Enrollment[]);
      }

      // Fetch available courses
      const { data: coursesData } = await supabase
        .from("courses")
        .select("*")
        .eq("is_active", true);

      if (coursesData) {
        setAvailableCourses(coursesData);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEnroll = async (course: Course) => {
    if (!profile?.id) return;
    
    setEnrollingCourseId(course.id);
    try {
      const enrollmentDate = new Date().toISOString();
      
      // Create enrollment
      const { data: enrollment, error } = await supabase
        .from("enrollments")
        .insert({
          student_id: profile.id,
          course_id: course.id,
          status: "active",
          enrollment_date: enrollmentDate,
        })
        .select()
        .single();

      if (error) throw error;

      // Send confirmation email
      await supabase.functions.invoke('send-enrollment-email', {
        body: {
          studentName: profile.full_name,
          studentEmail: profile.email,
          courseName: course.title,
          enrollmentDate,
        },
      });

      toast({
        title: "Enrollment successful!",
        description: `You have been enrolled in ${course.title}. A confirmation email has been sent.`,
      });

      // Refresh data
      fetchData();
    } catch (error: any) {
      console.error("Error enrolling:", error);
      toast({
        title: "Enrollment failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setEnrollingCourseId(null);
    }
  };

  const getProgressPercentage = (enrollmentDate: string, durationMonths: number) => {
    const start = new Date(enrollmentDate);
    const now = new Date();
    const totalDays = durationMonths * 30;
    const daysPassed = Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    return Math.min(Math.round((daysPassed / totalDays) * 100), 100);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge className="bg-green-500/10 text-green-600 border-green-500/20">Active</Badge>;
      case "completed":
        return <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/20">Completed</Badge>;
      case "pending_payment":
        return <Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20">Pending Payment</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  if (authLoading || isLoading) {
    return (
      <DashboardLayout role="student" userName={profile?.full_name || "Student"}>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </DashboardLayout>
    );
  }

  const activeCourses = enrollments.filter(e => e.status === "active");
  const completedCourses = enrollments.filter(e => e.status === "completed");

  return (
    <DashboardLayout role="student" userName={profile?.full_name || "Student"} userSubtitle={profile?.roll_number || ""}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-display font-bold">My Courses</h1>
          <p className="text-muted-foreground">Manage and track your enrolled courses</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 border-blue-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-blue-500/20 flex items-center justify-center">
                  <BookOpen className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{enrollments.length}</p>
                  <p className="text-sm text-muted-foreground">Total Enrolled</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-500/10 to-green-600/5 border-green-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-green-500/20 flex items-center justify-center">
                  <PlayCircle className="w-6 h-6 text-green-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{activeCourses.length}</p>
                  <p className="text-sm text-muted-foreground">In Progress</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-purple-500/10 to-purple-600/5 border-purple-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-purple-500/20 flex items-center justify-center">
                  <CheckCircle className="w-6 h-6 text-purple-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{completedCourses.length}</p>
                  <p className="text-sm text-muted-foreground">Completed</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-orange-500/10 to-orange-600/5 border-orange-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-orange-500/20 flex items-center justify-center">
                  <Award className="w-6 h-6 text-orange-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{completedCourses.length}</p>
                  <p className="text-sm text-muted-foreground">Certificates</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Courses Tabs */}
        <Tabs defaultValue="enrolled" className="space-y-4">
          <TabsList className="grid w-full grid-cols-3 lg:w-auto lg:inline-grid">
            <TabsTrigger value="enrolled">Enrolled Courses</TabsTrigger>
            <TabsTrigger value="completed">Completed</TabsTrigger>
            <TabsTrigger value="available">Browse Courses</TabsTrigger>
          </TabsList>

          <TabsContent value="enrolled" className="space-y-4">
            {activeCourses.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center">
                  <BookOpen className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="font-semibold mb-2">No Active Courses</h3>
                  <p className="text-muted-foreground mb-4">You don't have any active courses yet.</p>
                  <Button>Browse Courses</Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4">
                {activeCourses.map((enrollment) => (
                  <Card key={enrollment.id} className="overflow-hidden">
                    <CardContent className="p-6">
                      <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                        <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center shrink-0">
                          <BookOpen className="w-8 h-8 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-4 mb-2">
                            <div>
                              <h3 className="font-semibold text-lg">{enrollment.course.title}</h3>
                              <p className="text-sm text-muted-foreground line-clamp-1">{enrollment.course.description}</p>
                            </div>
                            {getStatusBadge(enrollment.status)}
                          </div>
                          <div className="flex items-center gap-4 text-sm text-muted-foreground mb-3">
                            <span className="flex items-center gap-1">
                              <Clock className="w-4 h-4" />
                              {enrollment.course.duration_months} months
                            </span>
                            <span className="flex items-center gap-1">
                              <Calendar className="w-4 h-4" />
                              Started: {new Date(enrollment.enrollment_date).toLocaleDateString()}
                            </span>
                          </div>
                          <div className="space-y-1">
                            <div className="flex justify-between text-sm">
                              <span>Progress</span>
                              <span>{getProgressPercentage(enrollment.enrollment_date, enrollment.course.duration_months)}%</span>
                            </div>
                            <Progress value={getProgressPercentage(enrollment.enrollment_date, enrollment.course.duration_months)} className="h-2" />
                          </div>
                        </div>
                        <div className="flex gap-2 lg:flex-col">
                          <Button size="sm" className="flex-1">Continue Learning</Button>
                          <Button size="sm" variant="outline" className="flex-1">View Details</Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="completed" className="space-y-4">
            {completedCourses.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center">
                  <CheckCircle className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="font-semibold mb-2">No Completed Courses</h3>
                  <p className="text-muted-foreground">Complete your enrolled courses to see them here.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4">
                {completedCourses.map((enrollment) => (
                  <Card key={enrollment.id}>
                    <CardContent className="p-6">
                      <div className="flex items-center gap-4">
                        <div className="w-16 h-16 rounded-xl bg-green-500/20 flex items-center justify-center">
                          <CheckCircle className="w-8 h-8 text-green-600" />
                        </div>
                        <div className="flex-1">
                          <h3 className="font-semibold">{enrollment.course.title}</h3>
                          <p className="text-sm text-muted-foreground">{enrollment.course.description}</p>
                        </div>
                        <Button variant="outline">
                          <Award className="w-4 h-4 mr-2" />
                          View Certificate
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="available" className="space-y-4">
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {availableCourses.map((course) => {
                const isEnrolled = enrollments.some(e => e.course.id === course.id);
                return (
                  <Card key={course.id} className="overflow-hidden hover:shadow-lg transition-shadow">
                    <div className="h-32 bg-gradient-to-br from-primary/20 via-primary/10 to-transparent flex items-center justify-center">
                      <BookOpen className="w-12 h-12 text-primary/60" />
                    </div>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg">{course.title}</CardTitle>
                      <CardDescription className="line-clamp-2">{course.description}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center justify-between text-sm text-muted-foreground mb-4">
                        <span className="flex items-center gap-1">
                          <Clock className="w-4 h-4" />
                          {course.duration_months} months
                        </span>
                        <span className="font-semibold text-foreground">₹{course.price.toLocaleString()}</span>
                      </div>
                      <Button 
                        className="w-full" 
                        disabled={isEnrolled || enrollingCourseId === course.id}
                        onClick={() => handleEnroll(course)}
                      >
                        {enrollingCourseId === course.id ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Enrolling...
                          </>
                        ) : isEnrolled ? (
                          "Already Enrolled"
                        ) : (
                          "Enroll Now"
                        )}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default StudentCourses;
