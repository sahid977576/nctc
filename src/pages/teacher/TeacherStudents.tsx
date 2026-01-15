import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Users, Eye, Mail, Phone, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Enrollment {
  id: string;
  status: string;
  enrollment_date: string;
  student: {
    id: string;
    full_name: string;
    email: string;
    phone: string;
    roll_number: string;
  };
  course: {
    id: string;
    title: string;
  };
}

const TeacherStudents = () => {
  const { profile } = useAuth();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    if (profile?.id) {
      fetchStudents();
    }
  }, [profile?.id]);

  const fetchStudents = async () => {
    try {
      // First get courses assigned to this teacher
      const { data: courses, error: coursesError } = await supabase
        .from("courses")
        .select("id, title")
        .eq("teacher_id", profile!.id);
      
      if (coursesError) throw coursesError;
      if (!courses || courses.length === 0) {
        setIsLoading(false);
        return;
      }

      const courseIds = courses.map(c => c.id);
      
      // Get all enrollments for these courses (not just active)
      const { data: enrollmentsData, error: enrollmentsError } = await supabase
        .from("enrollments")
        .select(`
          id,
          status,
          enrollment_date,
          course_id,
          student_id
        `)
        .in("course_id", courseIds);
      
      if (enrollmentsError) throw enrollmentsError;
      
      // Get student profiles
      const studentIds = enrollmentsData?.map(e => e.student_id) || [];
      const uniqueStudentIds = [...new Set(studentIds)];
      
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id, full_name, email, phone, roll_number")
        .in("id", uniqueStudentIds);
      
      if (profilesError) throw profilesError;
      
      // Map enrollments with student and course info
      const formattedEnrollments: Enrollment[] = (enrollmentsData || []).map(enrollment => {
        const studentProfile = profiles?.find(p => p.id === enrollment.student_id);
        const courseInfo = courses.find(c => c.id === enrollment.course_id);
        
        return {
          id: enrollment.id,
          status: enrollment.status,
          enrollment_date: enrollment.enrollment_date,
          student: {
            id: studentProfile?.id || "",
            full_name: studentProfile?.full_name || "Unknown",
            email: studentProfile?.email || "",
            phone: studentProfile?.phone || "",
            roll_number: studentProfile?.roll_number || "",
          },
          course: {
            id: courseInfo?.id || "",
            title: courseInfo?.title || "Unknown",
          },
        };
      });
      
      setEnrollments(formattedEnrollments);
    } catch (error) {
      console.error("Error fetching students:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge className="bg-green-500/10 text-green-600 border-green-500/20">Active</Badge>;
      case "completed":
        return <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/20">Completed</Badge>;
      case "pending_payment":
        return <Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20">Pending Payment</Badge>;
      case "dropped":
        return <Badge className="bg-red-500/10 text-red-600 border-red-500/20">Dropped</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const filteredEnrollments = enrollments.filter(enrollment =>
    enrollment.student.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    enrollment.student.roll_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    enrollment.student.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    enrollment.course.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const activeCount = enrollments.filter(e => e.status === "active").length;
  const pendingCount = enrollments.filter(e => e.status === "pending_payment").length;

  return (
    <DashboardLayout role="teacher" userName={profile?.full_name || "Teacher"}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-display font-bold">My Students</h1>
          <p className="text-muted-foreground">View all students enrolled in your courses</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-primary/20 flex items-center justify-center">
                  <Users className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{enrollments.length}</p>
                  <p className="text-sm text-muted-foreground">Total Students</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-green-500/10 to-green-600/5 border-green-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-green-500/20 flex items-center justify-center">
                  <BookOpen className="w-6 h-6 text-green-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{activeCount}</p>
                  <p className="text-sm text-muted-foreground">Active Students</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-yellow-500/10 to-yellow-600/5 border-yellow-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-yellow-500/20 flex items-center justify-center">
                  <Users className="w-6 h-6 text-yellow-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{pendingCount}</p>
                  <p className="text-sm text-muted-foreground">Pending Payment</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Search */}
        <div className="relative">
          <Input
            placeholder="Search by name, roll number, email, or course..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="max-w-md"
          />
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5" />
              Enrolled Students ({filteredEnrollments.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
              </div>
            ) : enrollments.length === 0 ? (
              <div className="text-center py-8">
                <Users className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="font-semibold mb-2">No Students Yet</h3>
                <p className="text-muted-foreground">No students have enrolled in your courses yet.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Roll No</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Course</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredEnrollments.map((enrollment) => (
                      <TableRow key={enrollment.id}>
                        <TableCell className="font-mono">{enrollment.student.roll_number || "N/A"}</TableCell>
                        <TableCell className="font-medium">{enrollment.student.full_name}</TableCell>
                        <TableCell>{enrollment.course.title}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 text-sm">
                            <Mail className="w-3 h-3 text-muted-foreground" />
                            {enrollment.student.email || "N/A"}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 text-sm">
                            <Phone className="w-3 h-3 text-muted-foreground" />
                            {enrollment.student.phone || "N/A"}
                          </div>
                        </TableCell>
                        <TableCell>{getStatusBadge(enrollment.status)}</TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="sm">
                            <Eye className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default TeacherStudents;
