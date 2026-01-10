import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Users, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";

const TeacherStudents = () => {
  const { profile } = useAuth();
  const [students, setStudents] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (profile?.id) {
      const fetchStudents = async () => {
        const { data: courses } = await supabase.from("courses").select("id").eq("teacher_id", profile.id);
        if (courses && courses.length > 0) {
          const courseIds = courses.map(c => c.id);
          const { data: enrollments } = await supabase.from("enrollments").select("*, student:profiles(*), course:courses(title)").in("course_id", courseIds).eq("status", "active");
          if (enrollments) setStudents(enrollments);
        }
        setIsLoading(false);
      };
      fetchStudents();
    }
  }, [profile?.id]);

  return (
    <DashboardLayout role="teacher" userName={profile?.full_name || "Teacher"}>
      <div className="space-y-6">
        <h1 className="text-2xl font-display font-bold">My Students</h1>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Users className="w-5 h-5" />Enrolled Students ({students.length})</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>
            ) : students.length === 0 ? (
              <div className="text-center py-8"><Users className="w-12 h-12 mx-auto text-muted-foreground mb-4" /><p className="text-muted-foreground">No students enrolled in your courses yet.</p></div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Roll No</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Course</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {students.map((enrollment) => (
                    <TableRow key={enrollment.id}>
                      <TableCell className="font-mono">{enrollment.student?.roll_number || "N/A"}</TableCell>
                      <TableCell className="font-medium">{enrollment.student?.full_name}</TableCell>
                      <TableCell>{enrollment.course?.title}</TableCell>
                      <TableCell>{enrollment.student?.email || "N/A"}</TableCell>
                      <TableCell><Badge className="bg-green-500/10 text-green-600">Active</Badge></TableCell>
                      <TableCell className="text-right"><Button variant="ghost" size="sm"><Eye className="w-4 h-4" /></Button></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default TeacherStudents;
