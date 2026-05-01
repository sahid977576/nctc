import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { BookOpen, Plus, Eye, Edit, Trash2, Percent, Tag } from "lucide-react";

interface Course {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  duration_months: number;
  price: number;
  offer_price: number | null;
  is_active: boolean;
  teacher_id: string | null;
}

const AdminCourses = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [form, setForm] = useState({
    title: "",
    slug: "",
    description: "",
    duration_months: 6,
    price: 0,
    offer_price: null as number | null,
    is_active: true,
  });

  useEffect(() => {
    fetchCourses();
  }, []);

  const fetchCourses = async () => {
    const { data } = await supabase.from("courses").select("*").order("created_at", { ascending: false });
    if (data) setCourses(data);
    setIsLoading(false);
  };

  const resetForm = () => {
    setForm({ title: "", slug: "", description: "", duration_months: 6, price: 0, offer_price: null, is_active: true });
  };

  const generateSlug = (title: string) => {
    return title.split('(')[0].trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  };

  const getDiscountPercentage = (price: number, offerPrice: number | null) => {
    if (offerPrice === null || offerPrice >= price) return null;
    return Math.round(((price - offerPrice) / price) * 100);
  };

  const handleCreate = async () => {
    if (!form.title) {
      toast({ title: "Title is required", variant: "destructive" });
      return;
    }
    
    try {
      const slug = form.slug || generateSlug(form.title);
      const { error } = await supabase.from("courses").insert({
        title: form.title,
        slug,
        description: form.description || null,
        duration_months: form.duration_months,
        price: form.price,
        offer_price: form.offer_price,
        is_active: form.is_active,
      });
      
      if (error) throw error;
      
      toast({ title: "Course created successfully!" });
      setIsCreateOpen(false);
      resetForm();
      fetchCourses();
    } catch (error: any) {
      toast({ title: "Error creating course", description: error.message, variant: "destructive" });
    }
  };

  const handleView = (course: Course) => {
    setSelectedCourse(course);
    setIsViewOpen(true);
  };

  const handleEditOpen = (course: Course) => {
    setSelectedCourse(course);
    setForm({
      title: course.title,
      slug: course.slug || "",
      description: course.description || "",
      duration_months: course.duration_months,
      price: course.price,
      offer_price: course.offer_price,
      is_active: course.is_active,
    });
    setIsEditOpen(true);
  };

  const handleEditSave = async () => {
    if (!selectedCourse) return;
    
    try {
      const slug = form.slug || generateSlug(form.title);
      const { error } = await supabase
        .from("courses")
        .update({
          title: form.title,
          slug,
          description: form.description || null,
          duration_months: form.duration_months,
          price: form.price,
          offer_price: form.offer_price,
          is_active: form.is_active,
        })
        .eq("id", selectedCourse.id);

      if (error) throw error;
      
      toast({ title: "Course updated successfully!" });
      setIsEditOpen(false);
      resetForm();
      fetchCourses();
    } catch (error: any) {
      toast({ title: "Error updating course", description: error.message, variant: "destructive" });
    }
  };

  const handleDeleteOpen = (course: Course) => {
    setSelectedCourse(course);
    setIsDeleteOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedCourse) return;
    
    try {
      const { error } = await supabase.from("courses").delete().eq("id", selectedCourse.id);
      if (error) throw error;
      
      toast({ title: "Course deleted successfully!" });
      setIsDeleteOpen(false);
      fetchCourses();
    } catch (error: any) {
      toast({ title: "Error deleting course", description: error.message, variant: "destructive" });
    }
  };

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Admin"}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-display font-bold">Courses Management</h1>
            <p className="text-sm text-muted-foreground">Manage all courses</p>
          </div>
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button onClick={resetForm}><Plus className="w-4 h-4 mr-2" />Add Course</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Course</DialogTitle>
                <DialogDescription>Add a new course to the system</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Title *</Label>
                  <Input value={form.title} onChange={(e) => setForm(prev => ({ ...prev, title: e.target.value, slug: prev.slug || generateSlug(e.target.value) }))} placeholder="e.g., Full Stack Development" />
                </div>
                <div className="space-y-2">
                  <Label>Slug (URL identifier)</Label>
                  <Input value={form.slug} onChange={(e) => setForm(prev => ({ ...prev, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') }))} placeholder="e.g., dca, adca, web-design" />
                  <p className="text-xs text-muted-foreground">Used in URLs like /register?course=dca. Auto-generated from title if empty.</p>
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea value={form.description} onChange={(e) => setForm(prev => ({ ...prev, description: e.target.value }))} placeholder="Course description..." />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Duration (months)</Label>
                    <Input type="number" min={1} value={form.duration_months} onChange={(e) => setForm(prev => ({ ...prev, duration_months: parseInt(e.target.value) || 1 }))} />
                  </div>
                  <div className="space-y-2">
                    <Label>Price (₹)</Label>
                    <Input type="number" min={0} value={form.price} onChange={(e) => setForm(prev => ({ ...prev, price: parseFloat(e.target.value) || 0 }))} />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="flex items-center gap-2">
                      <Tag className="w-4 h-4" />
                      Offer Price (₹)
                    </Label>
                    {form.offer_price !== null && getDiscountPercentage(form.price, form.offer_price) && (
                      <Badge className="bg-green-500/10 text-green-600 border-green-500/20">
                        <Percent className="w-3 h-3 mr-1" />
                        {getDiscountPercentage(form.price, form.offer_price)}% OFF
                      </Badge>
                    )}
                  </div>
                  <Input 
                    type="number" 
                    min={0} 
                    placeholder="Leave empty for no offer (0 = FREE)"
                    value={form.offer_price ?? ""} 
                    onChange={(e) => setForm(prev => ({ ...prev, offer_price: e.target.value === "" ? null : parseFloat(e.target.value) }))} 
                  />
                  <p className="text-xs text-muted-foreground">Set to 0 for a free course. Leave empty for no offer.</p>
                </div>
                <div className="flex items-center justify-between">
                  <Label>Active</Label>
                  <Switch checked={form.is_active} onCheckedChange={(checked) => setForm(prev => ({ ...prev, is_active: checked }))} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
                <Button onClick={handleCreate}>Create Course</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><BookOpen className="w-5 h-5" />All Courses ({courses.length})</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>
            ) : courses.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">No courses found. Create your first course!</div>
            ) : (
              <div className="overflow-x-auto -mx-4 sm:mx-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Title</TableHead>
                      <TableHead className="hidden sm:table-cell">Duration</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead className="hidden sm:table-cell">Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {courses.map((course) => {
                      const discount = getDiscountPercentage(course.price, course.offer_price);
                      return (
                        <TableRow key={course.id}>
                          <TableCell className="font-medium">
                            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
                              <span className="truncate max-w-[120px] sm:max-w-none">{course.title}</span>
                              {discount && (
                                <Badge className="bg-green-500/10 text-green-600 border-green-500/20 text-xs w-fit">
                                  {discount}% OFF
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">{course.duration_months} months</TableCell>
                          <TableCell>
                            {course.offer_price !== null ? (
                              <div className="text-xs sm:text-sm">
                                <span className="text-muted-foreground line-through text-xs hidden sm:inline">₹{course.price?.toLocaleString()}</span>
                                <span className="sm:ml-2 font-semibold text-green-600">
                                  {course.offer_price === 0 ? "FREE" : `₹${course.offer_price?.toLocaleString()}`}
                                </span>
                              </div>
                            ) : (
                              <span className="text-xs sm:text-sm">₹{course.price?.toLocaleString()}</span>
                            )}
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            <Badge className={course.is_active ? "bg-green-500/10 text-green-600" : "bg-red-500/10 text-red-600"}>
                              {course.is_active ? "Active" : "Inactive"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right space-x-1">
                            <Button variant="ghost" size="sm" onClick={() => handleView(course)}><Eye className="w-4 h-4" /></Button>
                            <Button variant="ghost" size="sm" onClick={() => handleEditOpen(course)}><Edit className="w-4 h-4" /></Button>
                            <Button variant="ghost" size="sm" onClick={() => handleDeleteOpen(course)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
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

        {/* View Dialog */}
        <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Course Details</DialogTitle>
            </DialogHeader>
            {selectedCourse && (
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-xl bg-primary/10 flex items-center justify-center">
                    <BookOpen className="w-8 h-8 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg">{selectedCourse.title}</h3>
                    <Badge className={selectedCourse.is_active ? "bg-green-500/10 text-green-600" : "bg-red-500/10 text-red-600"}>
                      {selectedCourse.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                </div>
                {selectedCourse.description && (
                  <p className="text-muted-foreground">{selectedCourse.description}</p>
                )}
                <div className="grid gap-3 pt-4 border-t">
                  <div className="flex justify-between"><span className="text-muted-foreground">Duration</span><span>{selectedCourse.duration_months} months</span></div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Price</span>
                    {selectedCourse.offer_price !== null ? (
                      <div>
                        <span className="text-muted-foreground line-through text-sm">₹{selectedCourse.price?.toLocaleString()}</span>
                        <span className="ml-2 font-semibold text-green-600">
                          {selectedCourse.offer_price === 0 ? "FREE" : `₹${selectedCourse.offer_price?.toLocaleString()}`}
                        </span>
                        {getDiscountPercentage(selectedCourse.price, selectedCourse.offer_price) && (
                          <Badge className="ml-2 bg-green-500/10 text-green-600 border-green-500/20">
                            {getDiscountPercentage(selectedCourse.price, selectedCourse.offer_price)}% OFF
                          </Badge>
                        )}
                      </div>
                    ) : (
                      <span>₹{selectedCourse.price?.toLocaleString()}</span>
                    )}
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
              <DialogTitle>Edit Course</DialogTitle>
              <DialogDescription>Update course information</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Title *</Label>
                <Input value={form.title} onChange={(e) => setForm(prev => ({ ...prev, title: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Slug (URL identifier)</Label>
                <Input value={form.slug} onChange={(e) => setForm(prev => ({ ...prev, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') }))} placeholder="e.g., dca" />
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea value={form.description} onChange={(e) => setForm(prev => ({ ...prev, description: e.target.value }))} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Duration (months)</Label>
                  <Input type="number" min={1} value={form.duration_months} onChange={(e) => setForm(prev => ({ ...prev, duration_months: parseInt(e.target.value) || 1 }))} />
                </div>
                <div className="space-y-2">
                  <Label>Price (₹)</Label>
                  <Input type="number" min={0} value={form.price} onChange={(e) => setForm(prev => ({ ...prev, price: parseFloat(e.target.value) || 0 }))} />
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="flex items-center gap-2">
                    <Tag className="w-4 h-4" />
                    Offer Price (₹)
                  </Label>
                  {form.offer_price !== null && getDiscountPercentage(form.price, form.offer_price) && (
                    <Badge className="bg-green-500/10 text-green-600 border-green-500/20">
                      <Percent className="w-3 h-3 mr-1" />
                      {getDiscountPercentage(form.price, form.offer_price)}% OFF
                    </Badge>
                  )}
                </div>
                <Input 
                  type="number" 
                  min={0} 
                  placeholder="Leave empty for no offer (0 = FREE)"
                  value={form.offer_price ?? ""} 
                  onChange={(e) => setForm(prev => ({ ...prev, offer_price: e.target.value === "" ? null : parseFloat(e.target.value) }))} 
                />
                <p className="text-xs text-muted-foreground">Set to 0 for a free course. Leave empty for no offer.</p>
              </div>
              <div className="flex items-center justify-between">
                <Label>Active</Label>
                <Switch checked={form.is_active} onCheckedChange={(checked) => setForm(prev => ({ ...prev, is_active: checked }))} />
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
              <AlertDialogTitle>Delete Course?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete "{selectedCourse?.title}". Students enrolled in this course may be affected.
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
      </div>
    </DashboardLayout>
  );
};

export default AdminCourses;
