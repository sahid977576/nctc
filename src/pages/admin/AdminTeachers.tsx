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
import { useToast } from "@/hooks/use-toast";
import { Users, Eye, Edit, Trash2, Plus, Search, UserPlus } from "lucide-react";

interface Teacher {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  user_id: string;
  username?: string;
}

const AdminTeachers = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedTeacher, setSelectedTeacher] = useState<Teacher | null>(null);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isAddLoading, setIsAddLoading] = useState(false);
  const [editForm, setEditForm] = useState({ full_name: "", email: "", phone: "" });
  const [addForm, setAddForm] = useState({ 
    full_name: "", 
    email: "", 
    phone: "", 
    username: "", 
    password: "" 
  });

  useEffect(() => {
    fetchTeachers();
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

  const handleView = (teacher: Teacher) => {
    setSelectedTeacher(teacher);
    setIsViewOpen(true);
  };

  const handleEditOpen = (teacher: Teacher) => {
    setSelectedTeacher(teacher);
    setEditForm({ full_name: teacher.full_name, email: teacher.email || "", phone: teacher.phone || "" });
    setIsEditOpen(true);
  };

  const handleEditSave = async () => {
    if (!selectedTeacher) return;
    try {
      const { error } = await supabase.from("profiles").update({
        full_name: editForm.full_name,
        email: editForm.email || null,
        phone: editForm.phone || null,
      }).eq("id", selectedTeacher.id);
      if (error) throw error;
      toast({ title: "Teacher updated!" });
      setIsEditOpen(false);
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
        // Don't fail the whole operation if email fails
      }

      toast({ 
        title: "Teacher added successfully!", 
        description: `Welcome email sent to ${addForm.email}` 
      });
      
      setIsAddOpen(false);
      setAddForm({ full_name: "", email: "", phone: "", username: "", password: "" });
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
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-display font-bold">Teachers Management</h1>
            <p className="text-muted-foreground">Manage all teachers</p>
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
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTeachers.map((teacher) => (
                    <TableRow key={teacher.id}>
                      <TableCell className="font-medium">{teacher.full_name}</TableCell>
                      <TableCell>{teacher.email || "N/A"}</TableCell>
                      <TableCell>{teacher.phone || "N/A"}</TableCell>
                      <TableCell>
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
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Add Teacher Dialog */}
        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Add New Teacher</DialogTitle>
              <DialogDescription>Create a new teacher account</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAddTeacher} className="space-y-4 py-4">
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
                  placeholder="Minimum 6 characters"
                  minLength={6}
                  required
                />
              </div>
              <DialogFooter className="pt-4">
                <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isAddLoading}>
                  {isAddLoading ? "Adding..." : "Add Teacher"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* View Dialog */}
        <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Teacher Details</DialogTitle>
            </DialogHeader>
            {selectedTeacher && (
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center text-2xl font-bold text-primary">
                    {selectedTeacher.full_name.charAt(0)}
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg">{selectedTeacher.full_name}</h3>
                    <Badge className="bg-green-500/10 text-green-600">Teacher</Badge>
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
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Edit Dialog */}
        <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Teacher</DialogTitle>
              <DialogDescription>Update teacher information</DialogDescription>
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
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsEditOpen(false)}>Cancel</Button>
              <Button onClick={handleEditSave}>Save</Button>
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
      </div>
    </DashboardLayout>
  );
};

export default AdminTeachers;
