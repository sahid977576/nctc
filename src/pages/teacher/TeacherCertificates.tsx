import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Award, Plus, Search, User, BookOpen, Calendar, CheckCircle, Download } from "lucide-react";
import { format } from "date-fns";
import { generateCertificatePDF } from "@/lib/generateCertificatePDF";

const TeacherCertificates = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isIssueOpen, setIsIssueOpen] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [selectedStudent, setSelectedStudent] = useState("");
  const [grade, setGrade] = useState("");
  const [finalScore, setFinalScore] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  // Fetch teacher's courses
  const { data: courses = [] } = useQuery({
    queryKey: ["teacher-courses", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return [];
      const { data, error } = await supabase
        .from("courses")
        .select("*")
        .eq("teacher_id", profile.id)
        .eq("is_active", true);
      if (error) throw error;
      return data;
    },
    enabled: !!profile?.id,
  });

  // Fetch enrolled students for selected course (show all enrolled, not just those who passed exams)
  const { data: enrolledStudents = [] } = useQuery({
    queryKey: ["enrolled-students-teacher", selectedCourse],
    queryFn: async () => {
      if (!selectedCourse) return [];
      
      // Get all enrollments for the course
      const { data: enrollments, error } = await supabase
        .from("enrollments")
        .select(`
          student_id,
          profiles:student_id (id, full_name, email, roll_number)
        `)
        .eq("course_id", selectedCourse)
        .eq("status", "active");
      if (error) throw error;

      // Get existing certificates
      const { data: existingCerts } = await supabase
        .from("certificates")
        .select("student_id")
        .eq("course_id", selectedCourse)
        .eq("status", "issued");

      const certifiedStudentIds = new Set(existingCerts?.map(c => c.student_id) || []);

      // Filter out already certified students
      return enrollments
        .filter((e: any) => e.profiles && !certifiedStudentIds.has(e.student_id))
        .map((e: any) => e.profiles);
    },
    enabled: !!selectedCourse,
  });

  // Fetch issued certificates
  const { data: certificates = [], isLoading } = useQuery({
    queryKey: ["teacher-certificates", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return [];
      const courseIds = courses.map((c: any) => c.id);
      if (courseIds.length === 0) return [];

      const { data, error } = await supabase
        .from("certificates")
        .select(`
          *,
          courses (title, duration_months),
          profiles:student_id (full_name, email, roll_number)
        `)
        .in("course_id", courseIds)
        .order("issue_date", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!profile?.id && courses.length > 0,
  });

  // Issue certificate mutation
  const issueCertificate = useMutation({
    mutationFn: async () => {
      // Generate certificate number
      const { data: certNum, error: numError } = await supabase.rpc("generate_certificate_number");
      if (numError) throw numError;

      const { error } = await supabase.from("certificates").insert({
        student_id: selectedStudent,
        course_id: selectedCourse,
        certificate_number: certNum,
        grade: grade || null,
        final_score: finalScore ? parseFloat(finalScore) : null,
        status: "issued",
        issued_by: profile?.id,
        issue_date: new Date().toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teacher-certificates"] });
      queryClient.invalidateQueries({ queryKey: ["enrolled-students-teacher"] });
      setIsIssueOpen(false);
      resetForm();
      toast({ title: "Certificate issued successfully!" });
    },
    onError: (error: any) => {
      toast({ title: "Error issuing certificate", description: error.message, variant: "destructive" });
    },
  });

  const resetForm = () => {
    setSelectedCourse("");
    setSelectedStudent("");
    setGrade("");
    setFinalScore("");
  };

  const handleDownload = async (cert: any) => {
    await generateCertificatePDF({
      studentName: cert.profiles?.full_name || "Student",
      courseName: cert.courses?.title || "Course",
      courseDuration: cert.courses?.duration_months,
      certificateNumber: cert.certificate_number,
      issueDate: cert.issue_date,
      grade: cert.grade,
      finalScore: cert.final_score,
      rollNumber: cert.profiles?.roll_number,
    });
  };

  const filteredCertificates = certificates.filter((cert: any) =>
    cert.profiles?.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    cert.certificate_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    cert.courses?.title?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const stats = {
    total: certificates.length,
    thisMonth: certificates.filter((c: any) => {
      const issueDate = new Date(c.issue_date);
      const now = new Date();
      return issueDate.getMonth() === now.getMonth() && issueDate.getFullYear() === now.getFullYear();
    }).length,
  };

  return (
    <DashboardLayout role="teacher" userName={profile?.full_name || "Teacher"} userSubtitle="Teacher">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Certificate Management</h1>
            <p className="text-muted-foreground">Issue and manage course certificates</p>
          </div>
          <Dialog open={isIssueOpen} onOpenChange={setIsIssueOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="w-4 h-4" />
                Issue Certificate
              </Button>
            </DialogTrigger>
            <DialogContent className="z-[200]">
              <DialogHeader>
                <DialogTitle>Issue New Certificate</DialogTitle>
                <DialogDescription>
                  Select a student and course to issue a completion certificate
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label>Course *</Label>
                  <Select value={selectedCourse} onValueChange={(v) => {
                    setSelectedCourse(v);
                    setSelectedStudent("");
                  }}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select course" />
                    </SelectTrigger>
                    <SelectContent className="z-[300]">
                      {courses.length === 0 ? (
                        <div className="p-2 text-sm text-muted-foreground text-center">
                          No courses assigned to you. Contact admin.
                        </div>
                      ) : (
                        courses.map((course: any) => (
                          <SelectItem key={course.id} value={course.id}>{course.title}</SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Student *</Label>
                  <Select value={selectedStudent} onValueChange={setSelectedStudent} disabled={!selectedCourse}>
                    <SelectTrigger>
                      <SelectValue placeholder={selectedCourse ? "Select student" : "Select course first"} />
                    </SelectTrigger>
                    <SelectContent className="z-[300]">
                      {enrolledStudents.length === 0 ? (
                        <div className="p-2 text-sm text-muted-foreground text-center">
                          No enrolled students found for this course
                        </div>
                      ) : (
                        enrolledStudents.map((student: any) => (
                          <SelectItem key={student.id} value={student.id}>
                            {student.full_name} ({student.roll_number || student.email})
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Grade</Label>
                    <Select value={grade} onValueChange={setGrade}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select grade" />
                      </SelectTrigger>
                      <SelectContent className="z-[300]">
                        <SelectItem value="A+">A+</SelectItem>
                        <SelectItem value="A">A</SelectItem>
                        <SelectItem value="B+">B+</SelectItem>
                        <SelectItem value="B">B</SelectItem>
                        <SelectItem value="C">C</SelectItem>
                        <SelectItem value="D">D</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Final Score (%)</Label>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      value={finalScore}
                      onChange={(e) => setFinalScore(e.target.value)}
                      placeholder="e.g., 85.5"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-4">
                  <Button variant="outline" onClick={() => {
                    setIsIssueOpen(false);
                    resetForm();
                  }}>
                    Cancel
                  </Button>
                  <Button
                    onClick={() => issueCertificate.mutate()}
                    disabled={!selectedCourse || !selectedStudent || issueCertificate.isPending}
                  >
                    <Award className="w-4 h-4 mr-2" />
                    Issue Certificate
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-primary/10">
                  <Award className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.total}</p>
                  <p className="text-sm text-muted-foreground">Total Issued</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-green-500/10">
                  <CheckCircle className="w-6 h-6 text-green-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.thisMonth}</p>
                  <p className="text-sm text-muted-foreground">This Month</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-blue-500/10">
                  <BookOpen className="w-6 h-6 text-blue-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{courses.length}</p>
                  <p className="text-sm text-muted-foreground">Active Courses</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by student name, certificate number, or course..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Certificates Table */}
        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : certificates.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Award className="w-12 h-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Certificates Issued</h3>
              <p className="text-muted-foreground text-center mb-4">
                Start issuing certificates to students who complete your courses
              </p>
              <Button onClick={() => setIsIssueOpen(true)} className="gap-2">
                <Plus className="w-4 h-4" />
                Issue First Certificate
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Issued Certificates</CardTitle>
              <CardDescription>
                {filteredCertificates.length} certificate{filteredCertificates.length !== 1 ? "s" : ""} found
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Certificate #</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead>Course</TableHead>
                    <TableHead>Grade</TableHead>
                    <TableHead>Score</TableHead>
                    <TableHead>Issue Date</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCertificates.map((cert: any) => (
                    <TableRow key={cert.id}>
                      <TableCell className="font-mono text-sm">{cert.certificate_number}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                            <User className="w-4 h-4 text-primary" />
                          </div>
                          <div>
                            <p className="font-medium">{cert.profiles?.full_name}</p>
                            <p className="text-xs text-muted-foreground">{cert.profiles?.roll_number}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{cert.courses?.title}</TableCell>
                      <TableCell>
                        {cert.grade ? (
                          <Badge variant="outline">{cert.grade}</Badge>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell>
                        {cert.final_score ? `${cert.final_score.toFixed(1)}%` : "-"}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Calendar className="w-3 h-3" />
                          {format(new Date(cert.issue_date), "PP")}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon" onClick={() => handleDownload(cert)}>
                          <Download className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
};

export default TeacherCertificates;
