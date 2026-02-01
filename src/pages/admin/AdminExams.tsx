import { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Plus, Clock, FileText, Users, Edit, Trash2, Eye, ClipboardList, CheckCircle, XCircle, Search, Filter } from "lucide-react";
import { Link } from "react-router-dom";
import { format } from "date-fns";

const AdminExams = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    course_id: "",
    duration_minutes: 60,
    total_marks: 100,
    passing_marks: 40,
    start_date: "",
    end_date: "",
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Form validation
  const validateForm = useCallback(() => {
    const errors: Record<string, string> = {};
    
    if (!formData.title.trim()) {
      errors.title = "Exam title is required";
    } else if (formData.title.length > 100) {
      errors.title = "Title must be less than 100 characters";
    }
    
    if (!formData.course_id) {
      errors.course_id = "Please select a course";
    }
    
    if (formData.duration_minutes < 5) {
      errors.duration_minutes = "Duration must be at least 5 minutes";
    } else if (formData.duration_minutes > 480) {
      errors.duration_minutes = "Duration cannot exceed 8 hours";
    }
    
    if (formData.total_marks < 1) {
      errors.total_marks = "Total marks must be at least 1";
    }
    
    if (formData.passing_marks > formData.total_marks) {
      errors.passing_marks = "Passing marks cannot exceed total marks";
    }
    
    if (formData.start_date && formData.end_date && new Date(formData.start_date) >= new Date(formData.end_date)) {
      errors.end_date = "End date must be after start date";
    }
    
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  }, [formData]);

  const handleFieldChange = useCallback((field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (formErrors[field]) {
      setFormErrors(prev => {
        const { [field]: _, ...rest } = prev;
        return rest;
      });
    }
  }, [formErrors]);

  // Fetch all courses
  const { data: courses = [] } = useQuery({
    queryKey: ["all-courses"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("courses")
        .select("*, profiles:teacher_id(full_name)")
        .eq("is_active", true)
        .order("title");
      if (error) throw error;
      return data;
    },
  });

  // Fetch ALL exams (admin sees all)
  const { data: exams = [], isLoading } = useQuery({
    queryKey: ["admin-all-exams"],
    queryFn: async () => {
      // Fetch exams with course info
      const { data: examsData, error: examsError } = await supabase
        .from("exams")
        .select(`
          *,
          courses!inner (id, title, teacher_id),
          exam_submissions (id)
        `)
        .order("created_at", { ascending: false });
      
      if (examsError) throw examsError;
      
      // Fetch teacher profiles separately for better reliability
      const teacherIds = [...new Set(examsData?.map(e => e.courses?.teacher_id).filter(Boolean))];
      const createdByIds = [...new Set(examsData?.map(e => e.created_by).filter(Boolean))];
      const allProfileIds = [...new Set([...teacherIds, ...createdByIds])];
      
      let profilesMap: Record<string, string> = {};
      if (allProfileIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", allProfileIds);
        
        profiles?.forEach(p => {
          profilesMap[p.id] = p.full_name;
        });
      }
      
      // Map the data with profiles
      return examsData?.map(exam => ({
        ...exam,
        courses: exam.courses ? {
          ...exam.courses,
          profiles: { full_name: profilesMap[exam.courses.teacher_id] || null }
        } : null,
        created_by_profile: exam.created_by ? { full_name: profilesMap[exam.created_by] || null } : null
      })) || [];
    },
  });

  // Create exam mutation
  const createExam = useMutation({
    mutationFn: async (data: typeof formData) => {
      const { error } = await supabase.from("exams").insert({
        ...data,
        created_by: profile?.id,
        start_date: data.start_date || null,
        end_date: data.end_date || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-all-exams"] });
      setIsCreateOpen(false);
      resetForm();
      toast({ title: "Exam created successfully!" });
    },
    onError: (error: any) => {
      toast({ title: "Error creating exam", description: error.message, variant: "destructive" });
    },
  });

  // Update exam mutation
  const updateExam = useMutation({
    mutationFn: async (data: typeof formData & { id: string }) => {
      const { id, ...rest } = data;
      const { error } = await supabase.from("exams").update({
        ...rest,
        start_date: rest.start_date || null,
        end_date: rest.end_date || null,
      }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-all-exams"] });
      setEditingExam(null);
      resetForm();
      toast({ title: "Exam updated successfully!" });
    },
    onError: (error: any) => {
      toast({ title: "Error updating exam", description: error.message, variant: "destructive" });
    },
  });

  // Delete exam mutation
  const deleteExam = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("exams").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-all-exams"] });
      toast({ title: "Exam deleted successfully!" });
    },
    onError: (error: any) => {
      toast({ title: "Error deleting exam", description: error.message, variant: "destructive" });
    },
  });

  // Toggle exam status mutation
  const toggleExamStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "draft" | "published" | "closed" }) => {
      const { error } = await supabase.from("exams").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_, { status }) => {
      queryClient.invalidateQueries({ queryKey: ["admin-all-exams"] });
      toast({ title: `Exam ${status === "closed" ? "completed" : status}!` });
    },
  });

  const resetForm = () => {
    setFormData({
      title: "",
      description: "",
      course_id: "",
      duration_minutes: 60,
      total_marks: 100,
      passing_marks: 40,
      start_date: "",
      end_date: "",
    });
    setFormErrors({});
  };

  const handleEdit = (exam: any) => {
    setEditingExam(exam);
    setFormData({
      title: exam.title,
      description: exam.description || "",
      course_id: exam.course_id,
      duration_minutes: exam.duration_minutes,
      total_marks: exam.total_marks,
      passing_marks: exam.passing_marks,
      start_date: exam.start_date ? format(new Date(exam.start_date), "yyyy-MM-dd'T'HH:mm") : "",
      end_date: exam.end_date ? format(new Date(exam.end_date), "yyyy-MM-dd'T'HH:mm") : "",
    });
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!validateForm()) {
      toast({ title: "Please fix the form errors", variant: "destructive" });
      return;
    }
    if (editingExam) {
      updateExam.mutate({ ...formData, id: editingExam.id });
    } else {
      createExam.mutate(formData);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "published": return "bg-green-500/10 text-green-500 border-green-500/20";
      case "draft": return "bg-yellow-500/10 text-yellow-500 border-yellow-500/20";
      case "closed": return "bg-gray-500/10 text-gray-500 border-gray-500/20";
      default: return "bg-gray-500/10 text-gray-500";
    }
  };

  // Filter exams
  const filteredExams = exams.filter((exam: any) => {
    const matchesSearch = exam.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      exam.courses?.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      exam.courses?.profiles?.full_name?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === "all" || exam.status === statusFilter;
    const matchesCourse = courseFilter === "all" || exam.course_id === courseFilter;
    return matchesSearch && matchesStatus && matchesCourse;
  });

  const examFormContent = (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="title" className="flex items-center gap-1">
            Exam Title <span className="text-destructive">*</span>
          </Label>
          <Input
            id="title"
            value={formData.title}
            onChange={(e) => handleFieldChange("title", e.target.value)}
            placeholder="Enter exam title"
            className={formErrors.title ? "border-destructive" : ""}
          />
          {formErrors.title && (
            <p className="text-xs text-destructive animate-in fade-in">{formErrors.title}</p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="course" className="flex items-center gap-1">
            Course <span className="text-destructive">*</span>
          </Label>
          <Select value={formData.course_id} onValueChange={(v) => handleFieldChange("course_id", v)}>
            <SelectTrigger className={formErrors.course_id ? "border-destructive" : ""}>
              <SelectValue placeholder="Select course" />
            </SelectTrigger>
            <SelectContent className="z-[300]">
              {courses.map((course: any) => (
                <SelectItem key={course.id} value={course.id}>
                  {course.title} {course.profiles?.full_name ? `(${course.profiles.full_name})` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {formErrors.course_id && (
            <p className="text-xs text-destructive animate-in fade-in">{formErrors.course_id}</p>
          )}
        </div>
      </div>
      
      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          value={formData.description}
          onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
          placeholder="Enter exam description and instructions"
          rows={3}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label htmlFor="duration">Duration (minutes) *</Label>
          <Input
            id="duration"
            type="number"
            min={1}
            value={formData.duration_minutes}
            onChange={(e) => setFormData(prev => ({ ...prev, duration_minutes: parseInt(e.target.value) }))}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="total_marks">Total Marks *</Label>
          <Input
            id="total_marks"
            type="number"
            min={1}
            value={formData.total_marks}
            onChange={(e) => setFormData(prev => ({ ...prev, total_marks: parseInt(e.target.value) }))}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="passing_marks">Passing Marks *</Label>
          <Input
            id="passing_marks"
            type="number"
            min={1}
            value={formData.passing_marks}
            onChange={(e) => setFormData(prev => ({ ...prev, passing_marks: parseInt(e.target.value) }))}
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="start_date">Start Date & Time</Label>
          <Input
            id="start_date"
            type="datetime-local"
            value={formData.start_date}
            onChange={(e) => setFormData(prev => ({ ...prev, start_date: e.target.value }))}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="end_date">End Date & Time</Label>
          <Input
            id="end_date"
            type="datetime-local"
            value={formData.end_date}
            onChange={(e) => setFormData(prev => ({ ...prev, end_date: e.target.value }))}
          />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-4">
        <Button type="button" variant="outline" onClick={() => {
          setIsCreateOpen(false);
          setEditingExam(null);
          resetForm();
        }}>
          Cancel
        </Button>
        <Button type="submit" disabled={createExam.isPending || updateExam.isPending}>
          {editingExam ? "Update Exam" : "Create Exam"}
        </Button>
      </div>
    </form>
  );

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Admin"} userSubtitle="Administrator">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Exam Management</h1>
            <p className="text-muted-foreground">View and manage all exams across all courses</p>
          </div>
          <Button onClick={() => setIsCreateOpen(true)} className="gap-2">
            <Plus className="w-4 h-4" />
            Create Exam
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-primary/10">
                  <FileText className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{exams.length}</p>
                  <p className="text-sm text-muted-foreground">Total Exams</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-green-500/10">
                  <Eye className="w-6 h-6 text-green-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{exams.filter((e: any) => e.status === "published").length}</p>
                  <p className="text-sm text-muted-foreground">Published</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-yellow-500/10">
                  <Edit className="w-6 h-6 text-yellow-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{exams.filter((e: any) => e.status === "draft").length}</p>
                  <p className="text-sm text-muted-foreground">Drafts</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-blue-500/10">
                  <Users className="w-6 h-6 text-blue-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">
                    {exams.reduce((acc: number, e: any) => acc + (e.exam_submissions?.length || 0), 0)}
                  </p>
                  <p className="text-sm text-muted-foreground">Submissions</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by exam title, course, or teacher..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full md:w-[180px]">
                  <Filter className="w-4 h-4 mr-2" />
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="published">Published</SelectItem>
                  <SelectItem value="closed">Closed</SelectItem>
                </SelectContent>
              </Select>
              <Select value={courseFilter} onValueChange={setCourseFilter}>
                <SelectTrigger className="w-full md:w-[200px]">
                  <SelectValue placeholder="Filter by course" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Courses</SelectItem>
                  {courses.map((course: any) => (
                    <SelectItem key={course.id} value={course.id}>{course.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Exams Table */}
        <Card>
          <CardContent className="pt-6">
            {isLoading ? (
              <div className="flex justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : filteredExams.length === 0 ? (
              <div className="text-center py-12">
                <FileText className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No exams found</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Exam Title</TableHead>
                      <TableHead>Course</TableHead>
                      <TableHead>Teacher</TableHead>
                      <TableHead>Duration</TableHead>
                      <TableHead>Marks</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Submissions</TableHead>
                      <TableHead>Schedule</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredExams.map((exam: any) => (
                      <TableRow key={exam.id}>
                        <TableCell className="font-medium">{exam.title}</TableCell>
                        <TableCell>{exam.courses?.title || "N/A"}</TableCell>
                        <TableCell>{exam.courses?.profiles?.full_name || exam.created_by_profile?.full_name || "N/A"}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Clock className="w-4 h-4 text-muted-foreground" />
                            {exam.duration_minutes} min
                          </div>
                        </TableCell>
                        <TableCell>
                          {exam.passing_marks}/{exam.total_marks}
                        </TableCell>
                        <TableCell>
                          <Badge className={getStatusColor(exam.status)}>
                            {exam.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="gap-1">
                            <Users className="w-3 h-3" />
                            {exam.exam_submissions?.length || 0}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {exam.start_date ? (
                            <span className="text-xs text-muted-foreground">
                              {format(new Date(exam.start_date), "dd MMM yyyy")}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">Not scheduled</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleEdit(exam)}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              asChild
                            >
                              <Link to={`/teacher/exams/${exam.id}/questions`}>
                                <ClipboardList className="w-4 h-4" />
                              </Link>
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              asChild
                            >
                              <Link to={`/teacher/exams/${exam.id}/submissions`}>
                                <Eye className="w-4 h-4" />
                              </Link>
                            </Button>
                            {exam.status === "draft" && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-green-500"
                                onClick={() => toggleExamStatus.mutate({ id: exam.id, status: "published" })}
                              >
                                <CheckCircle className="w-4 h-4" />
                              </Button>
                            )}
                            {exam.status !== "closed" && (
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="text-orange-500 hover:text-orange-600 hover:bg-orange-50 gap-1"
                                    title="Mark as Completed"
                                  >
                                    <CheckCircle className="w-4 h-4" />
                                    Complete
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Complete Exam?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      Are you sure you want to mark "{exam.title}" as completed? This will close the exam and prevent any further submissions from students.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => toggleExamStatus.mutate({ id: exam.id, status: "closed" })}
                                      className="bg-orange-500 text-white hover:bg-orange-600"
                                    >
                                      Complete Exam
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            )}
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button size="sm" variant="outline" className="text-destructive">
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete Exam?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This will permanently delete "{exam.title}" and all its questions and submissions. This action cannot be undone.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => deleteExam.mutate(exam.id)}
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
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
              </div>
            )}
          </CardContent>
        </Card>

        {/* Create/Edit Dialog */}
        <Dialog open={isCreateOpen || !!editingExam} onOpenChange={(open) => {
          if (!open) {
            setIsCreateOpen(false);
            setEditingExam(null);
            resetForm();
          }
        }}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto z-[200]">
            <DialogHeader>
              <DialogTitle>{editingExam ? "Edit Exam" : "Create New Exam"}</DialogTitle>
              <DialogDescription>
                {editingExam ? "Update the exam details below" : "Fill in the details to create a new exam"}
              </DialogDescription>
            </DialogHeader>
            {examFormContent}
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
};

export default AdminExams;
