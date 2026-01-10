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

  // Fetch all courses
  const { data: courses = [] } = useQuery({
    queryKey: ["all-courses"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("courses")
        .select("*, profiles:teacher_id (full_name)")
        .eq("is_active", true);
      if (error) throw error;
      return data;
    },
  });

  // Fetch eligible students for selected course
  const { data: eligibleStudents = [] } = useQuery({
    queryKey: ["eligible-students-admin", selectedCourse],
    queryFn: async () => {
      if (!selectedCourse) return [];
      
      const { data: enrollments, error } = await supabase
        .from("enrollments")
        .select(`
          student_id,
          profiles:student_id (id, full_name, email, roll_number)
        `)
        .eq("course_id", selectedCourse)
        .eq("status", "active");
      if (error) throw error;

      const { data: existingCerts } = await supabase
        .from("certificates")
        .select("student_id")
        .eq("course_id", selectedCourse)
        .eq("status", "issued");

      const certifiedStudentIds = new Set(existingCerts?.map(c => c.student_id) || []);

      return enrollments
        .filter((e: any) => !certifiedStudentIds.has(e.student_id))
        .map((e: any) => e.profiles);
    },
    enabled: !!selectedCourse,
  });

  // Fetch all certificates
  const { data: certificates = [], isLoading } = useQuery({
    queryKey: ["admin-certificates"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("certificates")
        .select(`
          *,
          courses (title, duration_months, profiles:teacher_id (full_name)),
          profiles:student_id (full_name, email, roll_number),
          issuer:issued_by (full_name)
        `)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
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

      const student = eligibleStudents.find((s: any) => s.id === selectedStudent);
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
      queryClient.invalidateQueries({ queryKey: ["eligible-students-admin"] });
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
      if (!selectedCourse || eligibleStudents.length === 0) {
        throw new Error("No eligible students to certify");
      }

      const course = courses.find((c: any) => c.id === selectedCourse);
      let successCount = 0;

      for (const student of eligibleStudents) {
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
      queryClient.invalidateQueries({ queryKey: ["eligible-students-admin"] });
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

  // Revoke certificate mutation
  const revokeCertificate = useMutation({
    mutationFn: async ({ certId, reason }: { certId: string; reason: string }) => {
      const { error } = await supabase
        .from("certificates")
        .update({
          status: "revoked",
          revoked_at: new Date().toISOString(),
          revoked_reason: reason,
        })
        .eq("id", certId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-certificates"] });
      setRevokeReason("");
      toast({ title: "Certificate revoked" });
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
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Bulk Issue Certificates</DialogTitle>
                  <DialogDescription>
                    Issue certificates to all eligible students in a course at once
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 pt-4">
                  <div className="space-y-2">
                    <Label>Course *</Label>
                    <Select value={selectedCourse} onValueChange={setSelectedCourse}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select course" />
                      </SelectTrigger>
                      <SelectContent>
                        {courses.map((course: any) => (
                          <SelectItem key={course.id} value={course.id}>
                            {course.title} {course.profiles?.full_name && `(${course.profiles.full_name})`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {selectedCourse && (
                    <div className="p-4 rounded-lg bg-muted">
                      <div className="flex items-center gap-2 text-sm">
                        <Users className="w-4 h-4 text-primary" />
                        <span className="font-medium">{eligibleStudents.length}</span>
                        <span className="text-muted-foreground">eligible student{eligibleStudents.length !== 1 ? "s" : ""} found</span>
                      </div>
                      {eligibleStudents.length > 0 && (
                        <div className="mt-2 text-xs text-muted-foreground">
                          {eligibleStudents.slice(0, 3).map((s: any) => s.full_name).join(", ")}
                          {eligibleStudents.length > 3 && ` and ${eligibleStudents.length - 3} more...`}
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
                      <SelectContent>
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
                      disabled={!selectedCourse || eligibleStudents.length === 0 || bulkIssueCertificates.isPending}
                    >
                      {bulkIssueCertificates.isPending ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                          Issuing...
                        </>
                      ) : (
                        <>
                          <Award className="w-4 h-4 mr-2" />
                          Issue {eligibleStudents.length} Certificate{eligibleStudents.length !== 1 ? "s" : ""}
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
              <DialogContent>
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
                      <SelectContent>
                        {courses.map((course: any) => (
                          <SelectItem key={course.id} value={course.id}>
                            {course.title} {course.profiles?.full_name && `(${course.profiles.full_name})`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Student *</Label>
                    <Select value={selectedStudent} onValueChange={setSelectedStudent} disabled={!selectedCourse}>
                      <SelectTrigger>
                        <SelectValue placeholder={selectedCourse ? "Select student" : "Select course first"} />
                      </SelectTrigger>
                      <SelectContent>
                        {eligibleStudents.length === 0 ? (
                          <div className="p-2 text-sm text-muted-foreground text-center">
                            No eligible students found
                          </div>
                        ) : (
                          eligibleStudents.map((student: any) => (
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
                        <SelectContent>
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

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
                  <p className="text-sm text-muted-foreground">Active</p>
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

        {/* Certificates Table with Tabs */}
        <Tabs value={selectedTab} onValueChange={setSelectedTab}>
          <TabsList>
            <TabsTrigger value="issued">Issued ({stats.issued})</TabsTrigger>
            <TabsTrigger value="revoked">Revoked ({stats.revoked})</TabsTrigger>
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
                  <p className="text-muted-foreground text-center mb-4">
                    {selectedTab === "issued" 
                      ? "No issued certificates yet. Start by issuing one!"
                      : selectedTab === "revoked"
                      ? "No revoked certificates."
                      : "No certificates found matching your search."}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardHeader>
                  <CardTitle>Certificates</CardTitle>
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
                        <TableHead>Status</TableHead>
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
                          <TableCell>{getStatusBadge(cert.status)}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <Calendar className="w-3 h-3" />
                              {format(new Date(cert.issue_date), "PP")}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              {cert.status === "issued" && (
                                <>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleDownload(cert)}
                                    title="Download PDF"
                                  >
                                    <Download className="w-4 h-4" />
                                  </Button>
                                  <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                      <Button variant="ghost" size="icon" className="text-orange-500" title="Revoke">
                                        <Ban className="w-4 h-4" />
                                      </Button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent>
                                      <AlertDialogHeader>
                                        <AlertDialogTitle>Revoke Certificate?</AlertDialogTitle>
                                        <AlertDialogDescription>
                                          This will revoke the certificate for {cert.profiles?.full_name}.
                                          Please provide a reason for revocation.
                                        </AlertDialogDescription>
                                      </AlertDialogHeader>
                                      <div className="py-4">
                                        <Label>Reason for revocation</Label>
                                        <Textarea
                                          value={revokeReason}
                                          onChange={(e) => setRevokeReason(e.target.value)}
                                          placeholder="Enter reason..."
                                          className="mt-2"
                                        />
                                      </div>
                                      <AlertDialogFooter>
                                        <AlertDialogCancel onClick={() => setRevokeReason("")}>Cancel</AlertDialogCancel>
                                        <AlertDialogAction
                                          className="bg-orange-500 hover:bg-orange-600"
                                          onClick={() => revokeCertificate.mutate({ certId: cert.id, reason: revokeReason })}
                                          disabled={!revokeReason.trim()}
                                        >
                                          Revoke Certificate
                                        </AlertDialogAction>
                                      </AlertDialogFooter>
                                    </AlertDialogContent>
                                  </AlertDialog>
                                </>
                              )}
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button variant="ghost" size="icon" className="text-destructive" title="Delete">
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Delete Certificate?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      This will permanently delete this certificate. This action cannot be undone.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction
                                      className="bg-destructive hover:bg-destructive/90"
                                      onClick={() => deleteCertificate.mutate(cert.id)}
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
