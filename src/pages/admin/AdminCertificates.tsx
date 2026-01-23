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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Award, Plus, Search, User, BookOpen, Calendar, CheckCircle, XCircle, Download, Trash2, Ban, Users, Mail } from "lucide-react";
import { format } from "date-fns";
import { generateCertificatePDF } from "@/lib/generateCertificatePDF";

const AdminCertificates = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isIssueOpen, setIsIssueOpen] = useState(false);
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [selectedStudent, setSelectedStudent] = useState("");
  const [grade, setGrade] = useState("");
  const [finalScore, setFinalScore] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [revokeReason, setRevokeReason] = useState("");
  const [selectedTab, setSelectedTab] = useState("issued");
  const [bulkGrade, setBulkGrade] = useState("");
  const [sendEmail, setSendEmail] = useState(true);

  // Fetch ALL courses (not filtered by is_active) for admin
  const { data: courses = [] } = useQuery({
    queryKey: ["all-courses-admin"],
    queryFn: async () => {
      // First get all courses
      const { data: coursesData, error: coursesError } = await supabase
        .from("courses")
        .select("id, title, teacher_id")
        .order("title");
      if (coursesError) throw coursesError;
      
      // Then get teacher names if needed
      const teacherIds = coursesData?.filter(c => c.teacher_id).map(c => c.teacher_id) || [];
      let teacherMap: Record<string, string> = {};
      
      if (teacherIds.length > 0) {
        const { data: teachers } = await supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", teacherIds);
        
        teachers?.forEach(t => {
          teacherMap[t.id] = t.full_name;
        });
      }
      
      return (coursesData || []).map(course => ({
        ...course,
        teacher_name: course.teacher_id ? teacherMap[course.teacher_id] : null
      }));
    },
  });

  // Fetch ALL enrolled students for selected course (not just eligible)
  const { data: enrolledStudents = [] } = useQuery({
    queryKey: ["enrolled-students-admin", selectedCourse],
    queryFn: async () => {
      if (!selectedCourse) return [];
      
      // Get all enrollments for this course
      const { data: enrollments, error: enrollError } = await supabase
        .from("enrollments")
        .select("student_id")
        .eq("course_id", selectedCourse);
      if (enrollError) throw enrollError;
      
      if (!enrollments || enrollments.length === 0) return [];
      
      const studentIds = enrollments.map(e => e.student_id);
      
      // Get student profiles
      const { data: students, error: studentsError } = await supabase
        .from("profiles")
        .select("id, full_name, email, roll_number")
        .in("id", studentIds);
      if (studentsError) throw studentsError;

      // Filter out already certified students
      const { data: existingCerts } = await supabase
        .from("certificates")
        .select("student_id")
        .eq("course_id", selectedCourse)
        .eq("status", "issued");

      const certifiedStudentIds = new Set(existingCerts?.map(c => c.student_id) || []);

      return (students || []).filter(s => !certifiedStudentIds.has(s.id));
    },
    enabled: !!selectedCourse,
  });

  // Fetch all certificates
  const { data: certificates = [], isLoading } = useQuery({
    queryKey: ["admin-certificates"],
    queryFn: async () => {
      // First fetch certificates
      const { data: certsData, error } = await supabase
        .from("certificates")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      
      if (!certsData || certsData.length === 0) return [];
      
      // Get unique IDs
      const courseIds = [...new Set(certsData.map(c => c.course_id))];
      const studentIds = [...new Set(certsData.map(c => c.student_id))];
      const issuerIds = [...new Set(certsData.filter(c => c.issued_by).map(c => c.issued_by))];
      
      // Fetch related data
      const [coursesRes, studentsRes, issuersRes] = await Promise.all([
        supabase.from("courses").select("id, title, duration_months, teacher_id").in("id", courseIds),
        supabase.from("profiles").select("id, full_name, email, roll_number").in("id", studentIds),
        issuerIds.length > 0 
          ? supabase.from("profiles").select("id, full_name").in("id", issuerIds)
          : Promise.resolve({ data: [] })
      ]);
      
      // Create lookup maps
      const courseMap: Record<string, any> = {};
      coursesRes.data?.forEach(c => { courseMap[c.id] = c; });
      
      const studentMap: Record<string, any> = {};
      studentsRes.data?.forEach(s => { studentMap[s.id] = s; });
      
      const issuerMap: Record<string, any> = {};
      (issuersRes.data || []).forEach((i: any) => { issuerMap[i.id] = i; });
      
      // Combine data
      return certsData.map(cert => ({
        ...cert,
        courses: courseMap[cert.course_id] || null,
        profiles: studentMap[cert.student_id] || null,
        issuer: cert.issued_by ? issuerMap[cert.issued_by] : null,
      }));
    },
  });

  // Send email notification
  const sendCertificateEmail = async (certData: {
    studentName: string;
    studentEmail: string;
    courseName: string;
    certificateNumber: string;
    grade?: string;
    finalScore?: number;
    issueDate: string;
  }) => {
    if (!certData.studentEmail) return;
    
    try {
      await supabase.functions.invoke("send-certificate-email", {
        body: certData,
      });
    } catch (error) {
      console.error("Failed to send email:", error);
    }
  };

  // Issue certificate mutation
  const issueCertificate = useMutation({
    mutationFn: async () => {
      const { data: certNum, error: numError } = await supabase.rpc("generate_certificate_number");
      if (numError) throw numError;

      const student = enrolledStudents.find((s: any) => s.id === selectedStudent);
      const course = courses.find((c: any) => c.id === selectedCourse);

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

      // Send email notification
      if (sendEmail && student?.email) {
        await sendCertificateEmail({
          studentName: student.full_name,
          studentEmail: student.email,
          courseName: course?.title || "",
          certificateNumber: certNum,
          grade: grade || undefined,
          finalScore: finalScore ? parseFloat(finalScore) : undefined,
          issueDate: format(new Date(), "MMMM d, yyyy"),
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-certificates"] });
      queryClient.invalidateQueries({ queryKey: ["enrolled-students-admin"] });
      setIsIssueOpen(false);
      resetForm();
      toast({ title: "Certificate issued successfully!", description: sendEmail ? "Email notification sent." : undefined });
    },
    onError: (error: any) => {
      toast({ title: "Error issuing certificate", description: error.message, variant: "destructive" });
    },
  });

  // Bulk issue certificates mutation
  const bulkIssueCertificates = useMutation({
    mutationFn: async () => {
      if (!selectedCourse || enrolledStudents.length === 0) {
        throw new Error("No students to certify");
      }

      const course = courses.find((c: any) => c.id === selectedCourse);
      let successCount = 0;

      for (const student of enrolledStudents) {
        try {
          const { data: certNum, error: numError } = await supabase.rpc("generate_certificate_number");
          if (numError) continue;

          const { error } = await supabase.from("certificates").insert({
            student_id: student.id,
            course_id: selectedCourse,
            certificate_number: certNum,
            grade: bulkGrade || null,
            status: "issued",
            issued_by: profile?.id,
            issue_date: new Date().toISOString(),
          });

          if (!error) {
            successCount++;
            
            // Send email notification
            if (sendEmail && student.email) {
              await sendCertificateEmail({
                studentName: student.full_name,
                studentEmail: student.email,
                courseName: course?.title || "",
                certificateNumber: certNum,
                grade: bulkGrade || undefined,
                issueDate: format(new Date(), "MMMM d, yyyy"),
              });
            }
          }
        } catch (err) {
          console.error("Error issuing certificate for student:", student.id, err);
        }
      }

      return successCount;
    },
    onSuccess: (count) => {
      queryClient.invalidateQueries({ queryKey: ["admin-certificates"] });
      queryClient.invalidateQueries({ queryKey: ["enrolled-students-admin"] });
      setIsBulkOpen(false);
      setSelectedCourse("");
      setBulkGrade("");
      toast({ 
        title: "Bulk certificates issued!", 
        description: `Successfully issued ${count} certificate${count !== 1 ? "s" : ""}.${sendEmail ? " Email notifications sent." : ""}` 
      });
    },
    onError: (error: any) => {
      toast({ title: "Error issuing certificates", description: error.message, variant: "destructive" });
    },
  });

  // Send revocation email
  const sendRevocationEmail = async (cert: any, reason: string) => {
    try {
      await supabase.functions.invoke("send-certificate-revoked-email", {
        body: {
          studentEmail: cert.profiles?.email,
          studentName: cert.profiles?.full_name || "Student",
          courseName: cert.courses?.title || "Course",
          certificateNumber: cert.certificate_number,
          revokedReason: reason,
          revokedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error("Failed to send revocation email:", error);
    }
  };

  // Revoke certificate mutation
  const revokeCertificate = useMutation({
    mutationFn: async ({ certId, reason, cert }: { certId: string; reason: string; cert: any }) => {
      const revokedAt = new Date().toISOString();
      const { error } = await supabase
        .from("certificates")
        .update({
          status: "revoked",
          revoked_at: revokedAt,
          revoked_reason: reason,
        })
        .eq("id", certId);
      if (error) throw error;
      
      // Send email notification if student has email
      if (cert?.profiles?.email) {
        await sendRevocationEmail(cert, reason);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-certificates"] });
      setRevokeReason("");
      toast({ title: "Certificate revoked", description: "Revocation notification sent to student" });
    },
    onError: (error: any) => {
      toast({ title: "Error revoking certificate", description: error.message, variant: "destructive" });
    },
  });

  // Delete certificate mutation
  const deleteCertificate = useMutation({
    mutationFn: async (certId: string) => {
      const { error } = await supabase.from("certificates").delete().eq("id", certId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-certificates"] });
      toast({ title: "Certificate deleted" });
    },
    onError: (error: any) => {
      toast({ title: "Error deleting certificate", description: error.message, variant: "destructive" });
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

  const filteredCertificates = certificates.filter((cert: any) => {
    const matchesSearch =
      cert.profiles?.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      cert.certificate_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      cert.courses?.title?.toLowerCase().includes(searchTerm.toLowerCase());
    
    if (selectedTab === "issued") return matchesSearch && cert.status === "issued";
    if (selectedTab === "revoked") return matchesSearch && cert.status === "revoked";
    if (selectedTab === "pending") return matchesSearch && cert.status === "pending";
    return matchesSearch;
  });

  const stats = {
    total: certificates.length,
    issued: certificates.filter((c: any) => c.status === "issued").length,
    revoked: certificates.filter((c: any) => c.status === "revoked").length,
    pending: certificates.filter((c: any) => c.status === "pending").length,
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "issued":
        return <Badge className="bg-green-500/10 text-green-600 border-green-500/20"><CheckCircle className="w-3 h-3 mr-1" />Issued</Badge>;
      case "revoked":
        return <Badge className="bg-red-500/10 text-red-600 border-red-500/20"><XCircle className="w-3 h-3 mr-1" />Revoked</Badge>;
      default:
        return <Badge variant="secondary">Pending</Badge>;
    }
  };

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Admin"} userSubtitle="Administrator">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Certificate Management</h1>
            <p className="text-muted-foreground">Issue, manage, and revoke certificates across all courses</p>
          </div>
          <div className="flex gap-2">
            {/* Bulk Issue Dialog */}
            <Dialog open={isBulkOpen} onOpenChange={setIsBulkOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" className="gap-2">
                  <Users className="w-4 h-4" />
                  Bulk Issue
                </Button>
              </DialogTrigger>
              <DialogContent className="z-[200]">
                <DialogHeader>
                  <DialogTitle>Bulk Issue Certificates</DialogTitle>
                  <DialogDescription>
                    Issue certificates to all enrolled students in a course at once
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 pt-4">
                  <div className="space-y-2">
                    <Label>Course *</Label>
                    <Select value={selectedCourse} onValueChange={setSelectedCourse}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select course" />
                      </SelectTrigger>
                      <SelectContent className="z-[300]">
                        {courses.map((course: any) => (
                          <SelectItem key={course.id} value={course.id}>
                            {course.title} {course.teacher_name && `(${course.teacher_name})`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {selectedCourse && (
                    <div className="p-4 rounded-lg bg-muted">
                      <div className="flex items-center gap-2 text-sm">
                        <Users className="w-4 h-4 text-primary" />
                        <span className="font-medium">{enrolledStudents.length}</span>
                        <span className="text-muted-foreground">enrolled student{enrolledStudents.length !== 1 ? "s" : ""} found</span>
                      </div>
                      {enrolledStudents.length > 0 && (
                        <div className="mt-2 text-xs text-muted-foreground">
                          {enrolledStudents.slice(0, 3).map((s: any) => s.full_name).join(", ")}
                          {enrolledStudents.length > 3 && ` and ${enrolledStudents.length - 3} more...`}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label>Grade (applied to all)</Label>
                    <Select value={bulkGrade} onValueChange={setBulkGrade}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select grade (optional)" />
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

                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="bulk-email"
                      checked={sendEmail}
                      onCheckedChange={(checked) => setSendEmail(checked as boolean)}
                    />
                    <Label htmlFor="bulk-email" className="cursor-pointer flex items-center gap-2">
                      <Mail className="w-4 h-4" />
                      Send email notifications to students
                    </Label>
                  </div>

                  <div className="flex justify-end gap-2 pt-4">
                    <Button variant="outline" onClick={() => {
                      setIsBulkOpen(false);
                      setSelectedCourse("");
                      setBulkGrade("");
                    }}>
                      Cancel
                    </Button>
                    <Button
                      onClick={() => bulkIssueCertificates.mutate()}
                      disabled={!selectedCourse || enrolledStudents.length === 0 || bulkIssueCertificates.isPending}
                    >
                      {bulkIssueCertificates.isPending ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                          Issuing...
                        </>
                      ) : (
                        <>
                          <Award className="w-4 h-4 mr-2" />
                          Issue {enrolledStudents.length} Certificate{enrolledStudents.length !== 1 ? "s" : ""}
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            {/* Single Issue Dialog */}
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
                            No courses available
                          </div>
                        ) : (
                          courses.map((course: any) => (
                            <SelectItem key={course.id} value={course.id}>
                              {course.title} {course.teacher_name && `(${course.teacher_name})`}
                            </SelectItem>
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

                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="send-email"
                      checked={sendEmail}
                      onCheckedChange={(checked) => setSendEmail(checked as boolean)}
                    />
                    <Label htmlFor="send-email" className="cursor-pointer flex items-center gap-2">
                      <Mail className="w-4 h-4" />
                      Send email notification to student
                    </Label>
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
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-primary/10">
                  <Award className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.total}</p>
                  <p className="text-sm text-muted-foreground">Total Certificates</p>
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
                  <p className="text-2xl font-bold">{stats.issued}</p>
                  <p className="text-sm text-muted-foreground">Issued</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-red-500/10">
                  <XCircle className="w-6 h-6 text-red-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.revoked}</p>
                  <p className="text-sm text-muted-foreground">Revoked</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-yellow-500/10">
                  <BookOpen className="w-6 h-6 text-yellow-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{courses.length}</p>
                  <p className="text-sm text-muted-foreground">Courses</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Search and Tabs */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by student name, certificate number, or course..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        <Tabs value={selectedTab} onValueChange={setSelectedTab}>
          <TabsList>
            <TabsTrigger value="issued">Issued ({stats.issued})</TabsTrigger>
            <TabsTrigger value="revoked">Revoked ({stats.revoked})</TabsTrigger>
            <TabsTrigger value="pending">Pending ({stats.pending})</TabsTrigger>
            <TabsTrigger value="all">All ({stats.total})</TabsTrigger>
          </TabsList>

          <TabsContent value={selectedTab} className="mt-4">
            {isLoading ? (
              <div className="flex justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : filteredCertificates.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <Award className="w-12 h-12 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Certificates Found</h3>
                  <p className="text-muted-foreground text-center">
                    {selectedTab === "all" ? "No certificates have been issued yet." : `No ${selectedTab} certificates found.`}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardHeader>
                  <CardTitle>Certificates</CardTitle>
                  <CardDescription>{filteredCertificates.length} certificate(s) found</CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Certificate #</TableHead>
                        <TableHead>Student</TableHead>
                        <TableHead>Course</TableHead>
                        <TableHead>Grade</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Issue Date</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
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
                            {cert.grade ? <Badge variant="outline">{cert.grade}</Badge> : "-"}
                          </TableCell>
                          <TableCell>{getStatusBadge(cert.status)}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <Calendar className="w-3 h-3" />
                              {format(new Date(cert.issue_date), "PP")}
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button variant="ghost" size="icon" onClick={() => handleDownload(cert)}>
                                <Download className="w-4 h-4" />
                              </Button>
                              {cert.status === "issued" && (
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button variant="ghost" size="icon" className="text-orange-500">
                                      <Ban className="w-4 h-4" />
                                    </Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>Revoke Certificate</AlertDialogTitle>
                                      <AlertDialogDescription>
                                        Are you sure you want to revoke this certificate? This action cannot be undone.
                                      </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <div className="py-4">
                                      <Label>Reason for revocation</Label>
                                      <Textarea
                                        placeholder="Enter reason..."
                                        value={revokeReason}
                                        onChange={(e) => setRevokeReason(e.target.value)}
                                        className="mt-2"
                                      />
                                    </div>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel onClick={() => setRevokeReason("")}>Cancel</AlertDialogCancel>
                                      <AlertDialogAction
                                        onClick={() => revokeCertificate.mutate({ certId: cert.id, reason: revokeReason, cert })}
                                        className="bg-orange-500 hover:bg-orange-600"
                                      >
                                        Revoke
                                      </AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              )}
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button variant="ghost" size="icon" className="text-red-500">
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Delete Certificate</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      Are you sure you want to permanently delete this certificate? This action cannot be undone.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => deleteCertificate.mutate(cert.id)}
                                      className="bg-red-500 hover:bg-red-600"
                                    >
                                      Delete
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default AdminCertificates;
