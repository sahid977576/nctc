import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Users, Eye, Edit, Trash2, Plus, Search, UserPlus, BookOpen, Upload, Calendar, MessageSquare } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface Teacher {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  user_id: string;
  username?: string;
  avatar_url?: string | null;
  date_of_birth?: string | null;
  bio?: string | null;
  teacher_message?: string | null;
}

interface Course {
  id: string;
  title: string;
  teacher_id: string | null;
}

const AdminTeachers = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedTeacher, setSelectedTeacher] = useState<Teacher | null>(null);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isAssignCoursesOpen, setIsAssignCoursesOpen] = useState(false);
  const [isAddLoading, setIsAddLoading] = useState(false);
  const [editForm, setEditForm] = useState({ full_name: "", email: "", phone: "", date_of_birth: "", bio: "", teacher_message: "" });
  const [addForm, setAddForm] = useState({ 
    full_name: "", 
    email: "", 
    phone: "", 
    username: "", 
    password: "",
    date_of_birth: "",
    bio: "",
    teacher_message: "",
  });
  const [selectedCourseToAssign, setSelectedCourseToAssign] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  useEffect(() => {
    fetchTeachers();
    fetchCourses();
  }, []);

  const fetchTeachers = async () => {
    // First get teacher user_ids from user_roles
    const { data: roleData } = await supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "teacher");
    
    if (!roleData || roleData.length === 0) {
      setTeachers([]);
      setIsLoading(false);
      return;
    }
    
    const teacherUserIds = roleData.map(r => r.user_id);
    
    // Then get profiles for these user_ids
    const { data: profileData } = await supabase
      .from("profiles")
      .select("*")
      .in("user_id", teacherUserIds);
    
    if (profileData) setTeachers(profileData);
    setIsLoading(false);
  };

  const fetchCourses = async () => {
    const { data } = await supabase.from("courses").select("id, title, teacher_id");
    if (data) setCourses(data);
  };

  const getTeacherCourses = (teacherId: string) => {
    return courses.filter(c => c.teacher_id === teacherId);
  };

  const getUnassignedCourses = () => {
    return courses.filter(c => !c.teacher_id || c.teacher_id === selectedTeacher?.id);
  };

  const handleAssignCourse = async () => {
    if (!selectedTeacher || !selectedCourseToAssign) return;
    
    try {
      const { error } = await supabase
        .from("courses")
        .update({ teacher_id: selectedTeacher.id })
        .eq("id", selectedCourseToAssign);
      
      if (error) throw error;
      
      toast({ title: "Course assigned successfully!" });
      setSelectedCourseToAssign("");
      fetchCourses();
    } catch (error: any) {
      toast({ title: "Error assigning course", description: error.message, variant: "destructive" });
    }
  };

  const handleUnassignCourse = async (courseId: string) => {
    try {
      const { error } = await supabase
        .from("courses")
        .update({ teacher_id: null })
        .eq("id", courseId);
      
      if (error) throw error;
      
      toast({ title: "Course unassigned successfully!" });
      fetchCourses();
    } catch (error: any) {
      toast({ title: "Error unassigning course", description: error.message, variant: "destructive" });
    }
  };

  const handleView = (teacher: Teacher) => {
    setSelectedTeacher(teacher);
    setIsViewOpen(true);
  };

  const handleEditOpen = (teacher: Teacher) => {
    setSelectedTeacher(teacher);
    setEditForm({ 
      full_name: teacher.full_name, 
      email: teacher.email || "", 
      phone: teacher.phone || "",
      date_of_birth: teacher.date_of_birth || "",
      bio: teacher.bio || "",
      teacher_message: teacher.teacher_message || "",
    });
    setPhotoPreview(teacher.avatar_url || null);
    setIsEditOpen(true);
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhotoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const uploadPhoto = async (teacherId: string): Promise<string | null> => {
    if (!photoFile) return null;
    
    const fileExt = photoFile.name.split(".").pop();
    const fileName = `teacher-${teacherId}-${Date.now()}.${fileExt}`;
    
    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(fileName, photoFile, { upsert: true });
    
    if (uploadError) {
      console.error("Upload error:", uploadError);
      return null;
    }
    
    const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(fileName);
    return urlData.publicUrl;
  };

  const handleEditSave = async () => {
    if (!selectedTeacher) return;
    try {
      let avatarUrl = selectedTeacher.avatar_url;
      
      if (photoFile) {
        setIsUploadingPhoto(true);
        const uploadedUrl = await uploadPhoto(selectedTeacher.id);
        if (uploadedUrl) avatarUrl = uploadedUrl;
        setIsUploadingPhoto(false);
      }

      const { error } = await supabase.from("profiles").update({
        full_name: editForm.full_name,
        email: editForm.email || null,
        phone: editForm.phone || null,
        date_of_birth: editForm.date_of_birth || null,
        bio: editForm.bio || null,
        teacher_message: editForm.teacher_message || null,
        avatar_url: avatarUrl,
      }).eq("id", selectedTeacher.id);
      if (error) throw error;
      toast({ title: "Teacher updated!" });
      setIsEditOpen(false);
      setPhotoFile(null);
      setPhotoPreview(null);
      fetchTeachers();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleDeleteConfirm = async () => {
    if (!selectedTeacher) return;
    try {
      await supabase.from("user_roles").delete().eq("user_id", selectedTeacher.user_id);
      await supabase.from("profiles").delete().eq("id", selectedTeacher.id);
      toast({ title: "Teacher deleted!" });
      setIsDeleteOpen(false);
      fetchTeachers();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleAddTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!addForm.full_name || !addForm.email || !addForm.username || !addForm.password) {
      toast({ title: "Please fill all required fields", variant: "destructive" });
      return;
    }

    if (addForm.password.length < 6) {
      toast({ title: "Password must be at least 6 characters", variant: "destructive" });
      return;
    }

    if (!photoFile) {
      toast({ title: "Please upload a photo for the teacher", variant: "destructive" });
      return;
    }

    setIsAddLoading(true);
    
    try {
      // Use the register edge function with teacher role
      const { data, error } = await supabase.functions.invoke('register-student', {
        body: {
          email: addForm.email,
          password: addForm.password,
          full_name: addForm.full_name,
          username: addForm.username,
          phone: addForm.phone || null,
          role: 'teacher',
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      // Get the profile ID and upload photo
      const { data: profileData } = await supabase
        .from("profiles")
        .select("id")
        .eq("user_id", data.userId)
        .single();

      if (profileData) {
        // Upload photo
        const avatarUrl = await uploadPhoto(profileData.id);
        
        // Update profile with additional fields
        await supabase.from("profiles").update({
          avatar_url: avatarUrl,
          date_of_birth: addForm.date_of_birth || null,
          bio: addForm.bio || null,
          teacher_message: addForm.teacher_message || null,
        }).eq("id", profileData.id);
      }

      // Send welcome email with credentials
      try {
        await supabase.functions.invoke('send-teacher-welcome-email', {
          body: {
            teacherName: addForm.full_name,
            teacherEmail: addForm.email,
            username: addForm.username,
            password: addForm.password,
          },
        });
      } catch (emailError) {
        console.error('Failed to send welcome email:', emailError);
      }

      toast({ 
        title: "Teacher added successfully!", 
        description: `Welcome email sent to ${addForm.email}` 
      });
      
      setIsAddOpen(false);
      setAddForm({ full_name: "", email: "", phone: "", username: "", password: "", date_of_birth: "", bio: "", teacher_message: "" });
      setPhotoFile(null);
      setPhotoPreview(null);
      fetchTeachers();
    } catch (error: any) {
      toast({ 
        title: "Error adding teacher", 
        description: error.message, 
        variant: "destructive" 
      });
    } finally {
      setIsAddLoading(false);
    }
  };

  const filteredTeachers = teachers.filter(t => 
    t.full_name?.toLowerCase().includes(search.toLowerCase()) || 
    t.email?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Admin"}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-display font-bold">Teachers Management</h1>
            <p className="text-sm text-muted-foreground">Manage all teachers</p>
          </div>
          <Button onClick={() => setIsAddOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add Teacher
          </Button>
        </div>

        {/* Search */}
        <div className="flex gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input 
              placeholder="Search by name or email..." 
              value={search} 
              onChange={(e) => setSearch(e.target.value)} 
              className="pl-10" 
            />
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5" />
              All Teachers ({filteredTeachers.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
              </div>
            ) : filteredTeachers.length === 0 ? (
              <div className="text-center py-12">
                <UserPlus className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No teachers found</h3>
                <p className="text-muted-foreground mb-4">Get started by adding your first teacher</p>
                <Button onClick={() => setIsAddOpen(true)}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Teacher
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto -mx-4 sm:mx-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead className="hidden md:table-cell">Email</TableHead>
                      <TableHead className="hidden lg:table-cell">Phone</TableHead>
                      <TableHead className="hidden sm:table-cell">Courses</TableHead>
                      <TableHead className="hidden sm:table-cell">Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                  {filteredTeachers.map((teacher) => {
                      const teacherCourses = getTeacherCourses(teacher.id);
                      return (
                        <TableRow key={teacher.id}>
                          <TableCell className="font-medium">{teacher.full_name}</TableCell>
                          <TableCell className="hidden md:table-cell">{teacher.email || "N/A"}</TableCell>
                          <TableCell className="hidden lg:table-cell">{teacher.phone || "N/A"}</TableCell>
                          <TableCell className="hidden sm:table-cell">
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="gap-1">
                                <BookOpen className="w-3 h-3" />
                                {teacherCourses.length}
                              </Badge>
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                className="h-6 px-2 text-xs"
                                onClick={() => { setSelectedTeacher(teacher); setIsAssignCoursesOpen(true); }}
                              >
                                Manage
                              </Button>
                            </div>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            <Badge className="bg-green-500/10 text-green-600">Active</Badge>
                          </TableCell>
                          <TableCell className="text-right space-x-1">
                            <Button variant="ghost" size="sm" onClick={() => handleView(teacher)}>
                              <Eye className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => handleEditOpen(teacher)}>
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => { setSelectedTeacher(teacher); setIsDeleteOpen(true); }}>
                              <Trash2 className="w-4 h-4 text-destructive" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Add Teacher Dialog */}
        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add New Teacher</DialogTitle>
              <DialogDescription>Create a new teacher account with photo and details for About page</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAddTeacher} className="space-y-4 py-4">
              {/* Photo Upload */}
              <div className="space-y-2">
                <Label>Teacher Photo *</Label>
                <div className="flex items-center gap-4">
                  <Avatar className="w-20 h-20 border-2 border-dashed border-primary/30">
                    {photoPreview ? (
                      <AvatarImage src={photoPreview} alt="Preview" />
                    ) : (
                      <AvatarFallback className="bg-muted">
                        <Upload className="w-6 h-6 text-muted-foreground" />
                      </AvatarFallback>
                    )}
                  </Avatar>
                  <div className="flex-1">
                    <Input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoChange}
                      className="cursor-pointer"
                    />
                    <p className="text-xs text-muted-foreground mt-1">Upload a professional photo for the About page</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="add-name">Full Name *</Label>
                  <Input 
                    id="add-name"
                    value={addForm.full_name} 
                    onChange={(e) => setAddForm({ ...addForm, full_name: e.target.value })} 
                    placeholder="John Doe"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="add-dob">Date of Birth</Label>
                  <Input 
                    id="add-dob"
                    type="date"
                    value={addForm.date_of_birth} 
                    onChange={(e) => setAddForm({ ...addForm, date_of_birth: e.target.value })} 
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="add-username">Username *</Label>
                  <Input 
                    id="add-username"
                    value={addForm.username} 
                    onChange={(e) => setAddForm({ ...addForm, username: e.target.value })} 
                    placeholder="johndoe"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="add-email">Email *</Label>
                  <Input 
                    id="add-email"
                    type="email" 
                    value={addForm.email} 
                    onChange={(e) => setAddForm({ ...addForm, email: e.target.value })} 
                    placeholder="john@example.com"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="add-phone">Phone</Label>
                  <Input 
                    id="add-phone"
                    value={addForm.phone} 
                    onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })} 
                    placeholder="+91 9876543210"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="add-password">Password *</Label>
                  <Input 
                    id="add-password"
                    type="password" 
                    value={addForm.password} 
                    onChange={(e) => setAddForm({ ...addForm, password: e.target.value })} 
                    placeholder="Min 6 characters"
                    minLength={6}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="add-bio">Bio / Specialization</Label>
                <Textarea 
                  id="add-bio"
                  value={addForm.bio} 
                  onChange={(e) => setAddForm({ ...addForm, bio: e.target.value })} 
                  placeholder="Brief description of qualifications and expertise..."
                  rows={2}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="add-message">Teacher's Message (for About page)</Label>
                <Textarea 
                  id="add-message"
                  value={addForm.teacher_message} 
                  onChange={(e) => setAddForm({ ...addForm, teacher_message: e.target.value })} 
                  placeholder="An inspirational message to display on the About Us page..."
                  rows={3}
                />
              </div>

              <DialogFooter className="pt-4">
                <Button type="button" variant="outline" onClick={() => { setIsAddOpen(false); setPhotoFile(null); setPhotoPreview(null); }}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isAddLoading || isUploadingPhoto}>
                  {isAddLoading ? "Adding..." : "Add Teacher"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* View Dialog */}
        <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Teacher Details</DialogTitle>
            </DialogHeader>
            {selectedTeacher && (
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <Avatar className="w-20 h-20 border-2 border-primary/20">
                    <AvatarImage src={selectedTeacher.avatar_url || undefined} alt={selectedTeacher.full_name} />
                    <AvatarFallback className="text-2xl bg-primary/10 text-primary">
                      {selectedTeacher.full_name.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <h3 className="font-semibold text-lg">{selectedTeacher.full_name}</h3>
                    <Badge variant="secondary">Teacher</Badge>
                    {selectedTeacher.date_of_birth && (
                      <p className="text-xs text-muted-foreground mt-1">
                        DOB: {new Date(selectedTeacher.date_of_birth).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                </div>
                <div className="grid gap-3 pt-4 border-t">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Email</span>
                    <span>{selectedTeacher.email || "N/A"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Phone</span>
                    <span>{selectedTeacher.phone || "N/A"}</span>
                  </div>
                  {selectedTeacher.bio && (
                    <div className="pt-2">
                      <span className="text-muted-foreground text-sm">Bio</span>
                      <p className="text-sm mt-1">{selectedTeacher.bio}</p>
                    </div>
                  )}
                  {selectedTeacher.teacher_message && (
                    <div className="pt-2">
                      <span className="text-muted-foreground text-sm">Message</span>
                      <p className="text-sm mt-1 italic">"{selectedTeacher.teacher_message}"</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Edit Dialog */}
        <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Teacher</DialogTitle>
              <DialogDescription>Update teacher information and About page details</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              {/* Photo Upload */}
              <div className="space-y-2">
                <Label>Teacher Photo</Label>
                <div className="flex items-center gap-4">
                  <Avatar className="w-20 h-20 border-2 border-dashed border-primary/30">
                    {photoPreview ? (
                      <AvatarImage src={photoPreview} alt="Preview" />
                    ) : (
                      <AvatarFallback className="bg-muted">
                        <Upload className="w-6 h-6 text-muted-foreground" />
                      </AvatarFallback>
                    )}
                  </Avatar>
                  <div className="flex-1">
                    <Input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoChange}
                      className="cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Full Name</Label>
                  <Input value={editForm.full_name} onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Date of Birth</Label>
                  <Input type="date" value={editForm.date_of_birth} onChange={(e) => setEditForm({ ...editForm, date_of_birth: e.target.value })} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input type="email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Phone</Label>
                  <Input value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Bio / Specialization</Label>
                <Textarea 
                  value={editForm.bio} 
                  onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })} 
                  placeholder="Brief description of qualifications..."
                  rows={2}
                />
              </div>

              <div className="space-y-2">
                <Label>Teacher's Message (for About page)</Label>
                <Textarea 
                  value={editForm.teacher_message} 
                  onChange={(e) => setEditForm({ ...editForm, teacher_message: e.target.value })} 
                  placeholder="Inspirational message..."
                  rows={3}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setIsEditOpen(false); setPhotoFile(null); setPhotoPreview(null); }}>Cancel</Button>
              <Button onClick={handleEditSave} disabled={isUploadingPhoto}>
                {isUploadingPhoto ? "Saving..." : "Save"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation */}
        <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Teacher?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete {selectedTeacher?.full_name}. This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleDeleteConfirm} className="bg-destructive text-destructive-foreground">
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Assign Courses Dialog */}
        <Dialog open={isAssignCoursesOpen} onOpenChange={setIsAssignCoursesOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Manage Course Assignments</DialogTitle>
              <DialogDescription>
                Assign or remove courses for {selectedTeacher?.full_name}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              {/* Current Courses */}
              <div className="space-y-2">
                <Label>Assigned Courses</Label>
                {selectedTeacher && getTeacherCourses(selectedTeacher.id).length === 0 ? (
                  <p className="text-sm text-muted-foreground py-2">No courses assigned yet</p>
                ) : (
                  <div className="space-y-2">
                    {selectedTeacher && getTeacherCourses(selectedTeacher.id).map(course => (
                      <div key={course.id} className="flex items-center justify-between p-2 rounded-lg bg-muted">
                        <div className="flex items-center gap-2">
                          <BookOpen className="w-4 h-4 text-primary" />
                          <span className="text-sm font-medium">{course.title}</span>
                        </div>
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="h-7 text-destructive hover:text-destructive"
                          onClick={() => handleUnassignCourse(course.id)}
                        >
                          Remove
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Assign New Course */}
              <div className="space-y-2 pt-4 border-t">
                <Label>Assign New Course</Label>
                <div className="flex gap-2">
                  <Select value={selectedCourseToAssign} onValueChange={setSelectedCourseToAssign}>
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder="Select a course" />
                    </SelectTrigger>
                    <SelectContent>
                      {getUnassignedCourses().filter(c => c.teacher_id !== selectedTeacher?.id).length === 0 ? (
                        <div className="p-2 text-sm text-muted-foreground text-center">
                          No unassigned courses available
                        </div>
                      ) : (
                        getUnassignedCourses().filter(c => c.teacher_id !== selectedTeacher?.id).map(course => (
                          <SelectItem key={course.id} value={course.id}>{course.title}</SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                  <Button 
                    onClick={handleAssignCourse} 
                    disabled={!selectedCourseToAssign}
                  >
                    Assign
                  </Button>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsAssignCoursesOpen(false)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
};

export default AdminTeachers;
