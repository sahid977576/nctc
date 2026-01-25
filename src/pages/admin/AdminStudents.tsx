import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { Users, Search, Eye, Edit, Trash2, BookOpen, Printer } from "lucide-react";
import { generateBatchIDCards } from "@/lib/generateBatchIDCards";
import IDCardPreview from "@/components/admin/IDCardPreview";

interface Student {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  roll_number: string | null;
  registration_number: string | null;
  avatar_url: string | null;
  user_id: string;
  father_name: string | null;
  date_of_birth: string | null;
}

interface Enrollment {
  id: string;
  status: string;
  enrollment_date: string;
  student: {
    id: string;
    full_name: string;
    email: string | null;
    roll_number: string | null;
  };
  course: {
    id: string;
    title: string;
  };
}

const AdminStudents = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [students, setStudents] = useState<Student[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [editForm, setEditForm] = useState({ full_name: "", email: "", phone: "", registration_number: "", father_name: "", date_of_birth: "" });
  
  // Batch selection state
  const [selectedStudents, setSelectedStudents] = useState<Set<string>>(new Set());
  const [isGeneratingBatch, setIsGeneratingBatch] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ current: 0, total: 0 });
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewData, setPreviewData] = useState<Array<{
    studentName: string;
    rollNumber: string;
    registrationNumber?: string;
    fatherName?: string;
    dateOfBirth?: string;
    phone?: string;
    courseName?: string;
    photoUrl?: string;
    validUntil?: string;
  }>>([]);

  useEffect(() => {
    fetchStudents();
    fetchEnrollments();
  }, []);

  const fetchStudents = async () => {
    // First get student user_ids from user_roles
    const { data: roleData } = await supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "student");
    
    if (!roleData || roleData.length === 0) {
      setStudents([]);
      setIsLoading(false);
      return;
    }
    
    const studentUserIds = roleData.map(r => r.user_id);
    
    // Then get profiles for these user_ids
    const { data: profileData } = await supabase
      .from("profiles")
      .select("*")
      .in("user_id", studentUserIds);
    
    if (profileData) setStudents(profileData);
    setIsLoading(false);
  };

  const fetchEnrollments = async () => {
    const { data } = await supabase
      .from("enrollments")
      .select(`
        id,
        status,
        enrollment_date,
        student:profiles!enrollments_student_id_fkey (id, full_name, email, roll_number),
        course:courses!enrollments_course_id_fkey (id, title)
      `)
      .order("created_at", { ascending: false });
    
    if (data) setEnrollments(data as unknown as Enrollment[]);
  };

  const handleView = (student: Student) => {
    setSelectedStudent(student);
    setIsViewOpen(true);
  };

  const handleEditOpen = (student: Student) => {
    setSelectedStudent(student);
    setEditForm({
      full_name: student.full_name,
      email: student.email || "",
      phone: student.phone || "",
      registration_number: student.registration_number || "",
      father_name: student.father_name || "",
      date_of_birth: student.date_of_birth || "",
    });
    setIsEditOpen(true);
  };

  const handleEditSave = async () => {
    if (!selectedStudent) return;
    
    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: editForm.full_name,
          email: editForm.email || null,
          phone: editForm.phone || null,
          registration_number: editForm.registration_number || null,
          father_name: editForm.father_name || null,
          date_of_birth: editForm.date_of_birth || null,
        })
        .eq("id", selectedStudent.id);

      if (error) throw error;
      
      toast({ title: "Student updated successfully!" });
      setIsEditOpen(false);
      fetchStudents();
    } catch (error: any) {
      toast({ title: "Error updating student", description: error.message, variant: "destructive" });
    }
  };

  const handleDeleteOpen = (student: Student) => {
    setSelectedStudent(student);
    setIsDeleteOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedStudent) return;
    
    try {
      // Delete user role first
      await supabase.from("user_roles").delete().eq("user_id", selectedStudent.user_id);
      
      // Delete profile
      const { error } = await supabase.from("profiles").delete().eq("id", selectedStudent.id);
      if (error) throw error;
      
      toast({ title: "Student deleted successfully!" });
      setIsDeleteOpen(false);
      fetchStudents();
    } catch (error: any) {
      toast({ title: "Error deleting student", description: error.message, variant: "destructive" });
    }
  };

  const filteredStudents = students.filter(s => 
    s.full_name?.toLowerCase().includes(search.toLowerCase()) || 
    s.roll_number?.toLowerCase().includes(search.toLowerCase()) ||
    s.email?.toLowerCase().includes(search.toLowerCase())
  );

  // Batch selection handlers
  const toggleSelectStudent = (studentId: string) => {
    setSelectedStudents(prev => {
      const next = new Set(prev);
      if (next.has(studentId)) {
        next.delete(studentId);
      } else {
        next.add(studentId);
      }
      return next;
    });
  };

  const selectAllStudents = () => {
    if (selectedStudents.size === filteredStudents.length) {
      setSelectedStudents(new Set());
    } else {
      setSelectedStudents(new Set(filteredStudents.map(s => s.id)));
    }
  };

  const preparePreviewData = async () => {
    const selectedStudentsList = filteredStudents.filter(s => selectedStudents.has(s.id) && s.roll_number);
    
    if (selectedStudentsList.length === 0) {
      toast({ title: "No students selected", description: "Please select students with roll numbers", variant: "destructive" });
      return;
    }

    // Fetch enrollments for selected students to get course names
    const studentUserIds = selectedStudentsList.map(s => s.user_id);
    const { data: enrollmentsData } = await supabase
      .from("enrollments")
      .select("student_id, courses (title)")
      .in("student_id", studentUserIds)
      .eq("status", "active");

    const courseMap = new Map<string, string>();
    enrollmentsData?.forEach((e: any) => {
      if (e.courses?.title) {
        courseMap.set(e.student_id, e.courses.title);
      }
    });

    const cardData = selectedStudentsList.map(student => ({
      studentName: student.full_name,
      rollNumber: student.roll_number!,
      registrationNumber: student.registration_number || undefined,
      fatherName: student.father_name || undefined,
      dateOfBirth: student.date_of_birth ? new Date(student.date_of_birth).toLocaleDateString("en-IN") : undefined,
      phone: student.phone || undefined,
      courseName: courseMap.get(student.user_id),
      photoUrl: student.avatar_url || undefined,
      validUntil: new Date(new Date().setFullYear(new Date().getFullYear() + 1)).toLocaleDateString("en-IN"),
    }));

    setPreviewData(cardData);
    setIsPreviewOpen(true);
  };

  const handleBatchGenerateIDCards = async () => {
    if (previewData.length === 0) {
      toast({ title: "No preview data", description: "Please preview first", variant: "destructive" });
      return;
    }

    setIsPreviewOpen(false);
    setIsGeneratingBatch(true);
    setBatchProgress({ current: 0, total: previewData.length });

    try {
      const cardDataWithExtras = previewData.map(p => ({
        ...p,
        email: undefined,
        phone: undefined,
      }));

      await generateBatchIDCards(cardDataWithExtras, (current, total) => {
        setBatchProgress({ current, total });
      });

      toast({ title: "ID Cards Generated!", description: `Successfully generated ${previewData.length} ID cards` });
      setSelectedStudents(new Set());
      setPreviewData([]);
    } catch (error: any) {
      toast({ title: "Error generating ID cards", description: error.message, variant: "destructive" });
    } finally {
      setIsGeneratingBatch(false);
      setBatchProgress({ current: 0, total: 0 });
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge className="bg-primary text-primary-foreground">Active</Badge>;
      case "completed":
        return <Badge variant="secondary">Completed</Badge>;
      case "pending_payment":
        return <Badge variant="outline">Pending Payment</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Admin"}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-display font-bold">Students Management</h1>
            <p className="text-sm text-muted-foreground">Manage all registered students and enrollments</p>
          </div>
        </div>

        <div className="flex gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search by name, roll number, or email..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
          </div>
        </div>

        <Tabs defaultValue="students" className="space-y-4">
          <TabsList>
            <TabsTrigger value="students">All Students ({filteredStudents.length})</TabsTrigger>
            <TabsTrigger value="enrollments">Enrolled Students ({enrollments.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="students">
            <Card>
              <CardHeader className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                    <Users className="w-5 h-5" />
                    All Students ({filteredStudents.length})
                  </CardTitle>
                  {selectedStudents.size > 0 && (
                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3">
                      <span className="text-sm text-muted-foreground">
                        {selectedStudents.size} selected
                      </span>
                      <Button 
                        onClick={preparePreviewData} 
                        disabled={isGeneratingBatch}
                        className="gap-2"
                      >
                        <Eye className="w-4 h-4" />
                        Preview ID Cards
                      </Button>
                    </div>
                  )}
                </div>
                {isGeneratingBatch && (
                  <div className="mt-4 space-y-2">
                    <div className="flex items-center justify-between text-sm text-muted-foreground">
                      <span>Generating ID cards...</span>
                      <span>{batchProgress.current} / {batchProgress.total}</span>
                    </div>
                    <Progress value={(batchProgress.current / batchProgress.total) * 100} />
                  </div>
                )}
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>
                ) : filteredStudents.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">No students found</div>
                ) : (
                  <div className="overflow-x-auto -mx-4 sm:mx-0">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-12">
                            <Checkbox 
                              checked={selectedStudents.size === filteredStudents.length && filteredStudents.length > 0}
                              onCheckedChange={selectAllStudents}
                            />
                          </TableHead>
                          <TableHead>Roll No</TableHead>
                          <TableHead className="hidden sm:table-cell">Reg. No</TableHead>
                          <TableHead>Name</TableHead>
                          <TableHead className="hidden md:table-cell">Email</TableHead>
                          <TableHead className="hidden lg:table-cell">Phone</TableHead>
                          <TableHead className="hidden sm:table-cell">Status</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredStudents.map((student) => (
                          <TableRow key={student.id} className={selectedStudents.has(student.id) ? "bg-muted/50" : ""}>
                            <TableCell>
                              <Checkbox 
                                checked={selectedStudents.has(student.id)}
                                onCheckedChange={() => toggleSelectStudent(student.id)}
                                disabled={!student.roll_number}
                              />
                            </TableCell>
                            <TableCell className="font-mono text-xs sm:text-sm">{student.roll_number || "N/A"}</TableCell>
                            <TableCell className="hidden sm:table-cell font-mono text-xs">{student.registration_number || "N/A"}</TableCell>
                            <TableCell className="font-medium">{student.full_name}</TableCell>
                            <TableCell className="hidden md:table-cell">{student.email || "N/A"}</TableCell>
                            <TableCell className="hidden lg:table-cell">{student.phone || "N/A"}</TableCell>
                            <TableCell className="hidden sm:table-cell"><Badge className="bg-primary text-primary-foreground">Active</Badge></TableCell>
                            <TableCell className="text-right space-x-1">
                              <Button variant="ghost" size="sm" onClick={() => handleView(student)}><Eye className="w-4 h-4" /></Button>
                              <Button variant="ghost" size="sm" onClick={() => handleEditOpen(student)}><Edit className="w-4 h-4" /></Button>
                              <Button variant="ghost" size="sm" onClick={() => handleDeleteOpen(student)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="enrollments">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><BookOpen className="w-5 h-5" />Enrolled Students ({enrollments.length})</CardTitle></CardHeader>
              <CardContent>
                {enrollments.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">No enrollments found</div>
                ) : (
                  <div className="overflow-x-auto -mx-4 sm:mx-0">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Roll No</TableHead>
                          <TableHead>Student Name</TableHead>
                          <TableHead className="hidden md:table-cell">Email</TableHead>
                          <TableHead className="hidden sm:table-cell">Course</TableHead>
                          <TableHead className="hidden lg:table-cell">Enrollment Date</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {enrollments.map((enrollment) => (
                          <TableRow key={enrollment.id}>
                            <TableCell className="font-mono text-xs sm:text-sm">{enrollment.student?.roll_number || "N/A"}</TableCell>
                            <TableCell className="font-medium">{enrollment.student?.full_name || "N/A"}</TableCell>
                            <TableCell className="hidden md:table-cell">{enrollment.student?.email || "N/A"}</TableCell>
                            <TableCell className="hidden sm:table-cell">{enrollment.course?.title || "N/A"}</TableCell>
                            <TableCell className="hidden lg:table-cell">{new Date(enrollment.enrollment_date).toLocaleDateString()}</TableCell>
                            <TableCell>{getStatusBadge(enrollment.status)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* View Dialog */}
        <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Student Details</DialogTitle>
            </DialogHeader>
            {selectedStudent && (
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center text-2xl font-bold text-primary">
                    {selectedStudent.full_name.charAt(0)}
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg">{selectedStudent.full_name}</h3>
                    <p className="text-sm text-muted-foreground font-mono">{selectedStudent.roll_number || "No roll number"}</p>
                  </div>
                </div>
                <div className="grid gap-3 pt-4 border-t">
                  <div className="flex justify-between"><span className="text-muted-foreground">Email</span><span>{selectedStudent.email || "N/A"}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Phone</span><span>{selectedStudent.phone || "N/A"}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Registration No</span><span className="font-mono">{selectedStudent.registration_number || "Not assigned"}</span></div>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Edit Dialog */}
        <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Student</DialogTitle>
              <DialogDescription>Update student information</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Full Name</Label>
                <Input value={editForm.full_name} onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input type="email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Registration No</Label>
                <Input 
                  value={editForm.registration_number} 
                  onChange={(e) => setEditForm({ ...editForm, registration_number: e.target.value })} 
                  placeholder="Enter registration number"
                />
              </div>
              <div className="space-y-2">
                <Label>Father's Name</Label>
                <Input 
                  value={editForm.father_name} 
                  onChange={(e) => setEditForm({ ...editForm, father_name: e.target.value })} 
                  placeholder="Enter father's name"
                />
              </div>
              <div className="space-y-2">
                <Label>Date of Birth</Label>
                <Input 
                  type="date"
                  value={editForm.date_of_birth} 
                  onChange={(e) => setEditForm({ ...editForm, date_of_birth: e.target.value })} 
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsEditOpen(false)}>Cancel</Button>
              <Button onClick={handleEditSave}>Save Changes</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation */}
        <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Student?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete {selectedStudent?.full_name}'s profile. This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleDeleteConfirm} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* ID Card Preview Dialog */}
        <Dialog open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Eye className="w-5 h-5" />
                ID Card Preview ({previewData.length} cards)
              </DialogTitle>
              <DialogDescription>
                Review how the ID cards will look before generating the PDF
              </DialogDescription>
            </DialogHeader>
            <ScrollArea className="h-[60vh] pr-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
                {previewData.map((card, index) => (
                  <div key={index} className="flex justify-center">
                    <IDCardPreview
                      studentName={card.studentName}
                      rollNumber={card.rollNumber}
                      registrationNumber={card.registrationNumber}
                      fatherName={card.fatherName}
                      dateOfBirth={card.dateOfBirth}
                      phone={card.phone}
                      courseName={card.courseName}
                      photoUrl={card.photoUrl}
                      validUntil={card.validUntil}
                    />
                  </div>
                ))}
              </div>
            </ScrollArea>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button variant="outline" onClick={() => setIsPreviewOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleBatchGenerateIDCards} className="gap-2">
                <Printer className="w-4 h-4" />
                Generate PDF ({previewData.length} cards)
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
};

export default AdminStudents;
