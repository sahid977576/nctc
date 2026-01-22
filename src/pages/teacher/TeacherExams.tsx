import { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { Plus, Clock, FileText, Users, Edit, Trash2, Eye, ClipboardList, CheckCircle, XCircle, Keyboard } from "lucide-react";
import { Link } from "react-router-dom";
import { format } from "date-fns";

const TeacherExams = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<any>(null);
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
    // Clear error when field is modified
    if (formErrors[field]) {
      setFormErrors(prev => {
        const { [field]: _, ...rest } = prev;
        return rest;
      });
    }
  }, [formErrors]);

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

  // Fetch exams for teacher's courses
  const { data: exams = [], isLoading } = useQuery({
    queryKey: ["teacher-exams", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return [];
      const courseIds = courses.map((c: any) => c.id);
      if (courseIds.length === 0) return [];
      
      const { data, error } = await supabase
        .from("exams")
        .select(`
          *,
          courses (title),
          exam_submissions (id)
        `)
        .in("course_id", courseIds)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!profile?.id && courses.length > 0,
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
      queryClient.invalidateQueries({ queryKey: ["teacher-exams"] });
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
      queryClient.invalidateQueries({ queryKey: ["teacher-exams"] });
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
      queryClient.invalidateQueries({ queryKey: ["teacher-exams"] });
      toast({ title: "Exam deleted successfully!" });
    },
    onError: (error: any) => {
      toast({ title: "Error deleting exam", description: error.message, variant: "destructive" });
    },
  });

  // Publish/unpublish/close exam mutation
  const toggleExamStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "draft" | "published" | "closed" }) => {
      const { error } = await supabase.from("exams").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_, { status }) => {
      queryClient.invalidateQueries({ queryKey: ["teacher-exams"] });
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
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                handleSubmit();
              }
            }}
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
    <DashboardLayout role="teacher" userName={profile?.full_name || "Teacher"} userSubtitle="Teacher">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Exam Management</h1>
            <p className="text-muted-foreground">Create and manage exams for your courses</p>
          </div>
          <Dialog open={isCreateOpen || !!editingExam} onOpenChange={(open) => {
            if (!open) {
              setIsCreateOpen(false);
              setEditingExam(null);
              resetForm();
            } else {
              setIsCreateOpen(true);
            }
          }}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="w-4 h-4" />
                Create Exam
              </Button>
            </DialogTrigger>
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

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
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

        {/* Exams List */}
        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : exams.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FileText className="w-12 h-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Exams Yet</h3>
              <p className="text-muted-foreground text-center mb-4">
                Create your first exam to get started
              </p>
              <Button onClick={() => setIsCreateOpen(true)} className="gap-2">
                <Plus className="w-4 h-4" />
                Create Exam
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {exams.map((exam: any) => (
              <Card key={exam.id} className="hover:shadow-md transition-shadow">
                <CardContent className="pt-6">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-lg font-semibold">{exam.title}</h3>
                        <Badge className={getStatusColor(exam.status)}>{exam.status}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mb-3">{exam.courses?.title}</p>
                      <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Clock className="w-4 h-4" />
                          {exam.duration_minutes} mins
                        </span>
                        <span>Total: {exam.total_marks} marks</span>
                        <span>Pass: {exam.passing_marks} marks</span>
                        <span className="flex items-center gap-1">
                          <Users className="w-4 h-4" />
                          {exam.exam_submissions?.length || 0} submissions
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Button variant="outline" size="sm" asChild>
                        <Link to={`/teacher/exams/${exam.id}/questions`}>
                          <ClipboardList className="w-4 h-4 mr-1" />
                          Questions
                        </Link>
                      </Button>
                      <Button variant="outline" size="sm" asChild>
                        <Link to={`/teacher/exams/${exam.id}/submissions`}>
                          <Users className="w-4 h-4 mr-1" />
                          Grade
                        </Link>
                      </Button>
                      
                      {/* Publish/Draft Toggle */}
                      {exam.status !== "closed" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => toggleExamStatus.mutate({
                            id: exam.id,
                            status: exam.status === "published" ? "draft" : "published"
                          })}
                        >
                          {exam.status === "published" ? (
                            <>
                              <XCircle className="w-4 h-4 mr-1" />
                              Unpublish
                            </>
                          ) : (
                            <>
                              <Eye className="w-4 h-4 mr-1" />
                              Publish
                            </>
                          )}
                        </Button>
                      )}

                      {/* Complete Exam Button */}
                      {exam.status === "published" && (
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="outline" size="sm" className="text-orange-600 border-orange-600 hover:bg-orange-50">
                              <CheckCircle className="w-4 h-4 mr-1" />
                              Complete
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Complete Exam</AlertDialogTitle>
                              <AlertDialogDescription>
                                Are you sure you want to mark this exam as complete? Students will no longer be able to take or submit this exam.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => toggleExamStatus.mutate({ id: exam.id, status: "closed" })}
                                className="bg-orange-600 hover:bg-orange-700"
                              >
                                Complete Exam
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      )}
                      
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEdit(exam)}
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                      
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="sm" className="text-red-500">
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete Exam</AlertDialogTitle>
                            <AlertDialogDescription>
                              Are you sure you want to delete this exam? All questions and submissions will also be deleted. This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => deleteExam.mutate(exam.id)}
                              className="bg-red-500 hover:bg-red-600"
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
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

export default TeacherExams;
