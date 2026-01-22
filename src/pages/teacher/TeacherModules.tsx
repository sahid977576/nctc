import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useToast } from "@/hooks/use-toast";
import { BookOpen, Plus, Trash2, Edit2, GripVertical, Play, Clock, FileText, Upload, X, Video } from "lucide-react";

interface Lesson {
  id: string;
  title: string;
  content: string;
  video_url: string;
  duration_minutes: number;
  lesson_order: number;
  is_published: boolean;
}

interface Module {
  id: string;
  title: string;
  description: string;
  module_order: number;
  is_published: boolean;
  course_id: string;
  lessons: Lesson[];
}

interface Course {
  id: string;
  title: string;
}

const TeacherModules = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>("");
  const [modules, setModules] = useState<Module[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModuleDialogOpen, setIsModuleDialogOpen] = useState(false);
  const [isLessonDialogOpen, setIsLessonDialogOpen] = useState(false);
  const [editingModule, setEditingModule] = useState<Module | null>(null);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [currentModuleId, setCurrentModuleId] = useState<string>("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [videoFile, setVideoFile] = useState<File | null>(null);

  const [moduleForm, setModuleForm] = useState({ title: "", description: "", is_published: false });
  const [lessonForm, setLessonForm] = useState({
    title: "",
    content: "",
    video_url: "",
    duration_minutes: 10,
    is_published: false,
  });

  useEffect(() => {
    if (profile?.id) {
      fetchCourses();
    }
  }, [profile?.id]);

  useEffect(() => {
    if (selectedCourseId) {
      fetchModules();
    }
  }, [selectedCourseId]);

  const fetchCourses = async () => {
    const { data } = await supabase
      .from("courses")
      .select("id, title")
      .eq("teacher_id", profile?.id);
    if (data) {
      setCourses(data);
      if (data.length > 0) setSelectedCourseId(data[0].id);
    }
    setIsLoading(false);
  };

  const fetchModules = async () => {
    const { data: modulesData } = await supabase
      .from("modules")
      .select("*")
      .eq("course_id", selectedCourseId)
      .order("module_order");

    if (modulesData) {
      const modulesWithLessons = await Promise.all(
        modulesData.map(async (module) => {
          const { data: lessons } = await supabase
            .from("lessons")
            .select("*")
            .eq("module_id", module.id)
            .order("lesson_order");
          return { ...module, lessons: lessons || [] };
        })
      );
      setModules(modulesWithLessons);
    }
  };

  const handleSaveModule = async () => {
    try {
      if (editingModule) {
        await supabase
          .from("modules")
          .update(moduleForm)
          .eq("id", editingModule.id);
        toast({ title: "Module updated!" });
      } else {
        const maxOrder = modules.length > 0 ? Math.max(...modules.map(m => m.module_order)) : 0;
        await supabase
          .from("modules")
          .insert({
            ...moduleForm,
            course_id: selectedCourseId,
            module_order: maxOrder + 1,
          });
        toast({ title: "Module created!" });
      }
      setIsModuleDialogOpen(false);
      setEditingModule(null);
      setModuleForm({ title: "", description: "", is_published: false });
      fetchModules();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleVideoUpload = async (file: File): Promise<string | null> => {
    try {
      setIsUploading(true);
      setUploadProgress(0);
      
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `${profile?.id}/${fileName}`;
      
      const { data, error } = await supabase.storage
        .from('lesson-videos')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false,
        });
      
      if (error) throw error;
      
      const { data: urlData } = supabase.storage
        .from('lesson-videos')
        .getPublicUrl(filePath);
      
      setUploadProgress(100);
      return urlData.publicUrl;
    } catch (error: any) {
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
      return null;
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 500 * 1024 * 1024) { // 500MB limit
        toast({ title: "File too large", description: "Maximum file size is 500MB", variant: "destructive" });
        return;
      }
      setVideoFile(file);
    }
  };

  const removeVideo = () => {
    setVideoFile(null);
    setLessonForm({ ...lessonForm, video_url: "" });
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSaveLesson = async () => {
    try {
      let videoUrl = lessonForm.video_url;
      
      // Upload new video if selected
      if (videoFile) {
        const uploadedUrl = await handleVideoUpload(videoFile);
        if (uploadedUrl) {
          videoUrl = uploadedUrl;
        } else {
          return; // Upload failed
        }
      }
      
      const lessonData = { ...lessonForm, video_url: videoUrl };
      
      if (editingLesson) {
        await supabase
          .from("lessons")
          .update(lessonData)
          .eq("id", editingLesson.id);
        toast({ title: "Lesson updated!" });
      } else {
        const module = modules.find(m => m.id === currentModuleId);
        const maxOrder = module?.lessons.length ? Math.max(...module.lessons.map(l => l.lesson_order)) : 0;
        await supabase
          .from("lessons")
          .insert({
            ...lessonData,
            module_id: currentModuleId,
            lesson_order: maxOrder + 1,
          });
        toast({ title: "Lesson created!" });
      }
      setIsLessonDialogOpen(false);
      setEditingLesson(null);
      setVideoFile(null);
      setLessonForm({ title: "", content: "", video_url: "", duration_minutes: 10, is_published: false });
      fetchModules();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const deleteModule = async (moduleId: string) => {
    if (!confirm("Delete this module and all its lessons?")) return;
    await supabase.from("modules").delete().eq("id", moduleId);
    toast({ title: "Module deleted" });
    fetchModules();
  };

  const deleteLesson = async (lessonId: string) => {
    if (!confirm("Delete this lesson?")) return;
    await supabase.from("lessons").delete().eq("id", lessonId);
    toast({ title: "Lesson deleted" });
    fetchModules();
  };

  const openEditModule = (module: Module) => {
    setEditingModule(module);
    setModuleForm({ title: module.title, description: module.description || "", is_published: module.is_published });
    setIsModuleDialogOpen(true);
  };

  const openEditLesson = (lesson: Lesson, moduleId: string) => {
    setEditingLesson(lesson);
    setCurrentModuleId(moduleId);
    setVideoFile(null);
    setLessonForm({
      title: lesson.title,
      content: lesson.content || "",
      video_url: lesson.video_url || "",
      duration_minutes: lesson.duration_minutes,
      is_published: lesson.is_published,
    });
    setIsLessonDialogOpen(true);
  };

  const openAddLesson = (moduleId: string) => {
    setCurrentModuleId(moduleId);
    setEditingLesson(null);
    setVideoFile(null);
    setLessonForm({ title: "", content: "", video_url: "", duration_minutes: 10, is_published: false });
    setIsLessonDialogOpen(true);
  };

  return (
    <DashboardLayout role="teacher" userName={profile?.full_name || "Teacher"}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold">Course Modules</h1>
            <p className="text-muted-foreground">Organize your course content into modules and lessons</p>
          </div>
          <Dialog open={isModuleDialogOpen} onOpenChange={setIsModuleDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={() => { setEditingModule(null); setModuleForm({ title: "", description: "", is_published: false }); }}>
                <Plus className="w-4 h-4 mr-2" />
                Add Module
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingModule ? "Edit Module" : "Add New Module"}</DialogTitle>
                <DialogDescription>Create structured content for your course</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Title</Label>
                  <Input
                    value={moduleForm.title}
                    onChange={(e) => setModuleForm({ ...moduleForm, title: e.target.value })}
                    placeholder="e.g., Introduction to Programming"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea
                    value={moduleForm.description}
                    onChange={(e) => setModuleForm({ ...moduleForm, description: e.target.value })}
                    placeholder="Brief description of this module"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label>Published</Label>
                  <Switch
                    checked={moduleForm.is_published}
                    onCheckedChange={(checked) => setModuleForm({ ...moduleForm, is_published: checked })}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsModuleDialogOpen(false)}>Cancel</Button>
                <Button onClick={handleSaveModule}>{editingModule ? "Update" : "Create"}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {/* Course Selector */}
        {courses.length > 1 && (
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <Label>Select Course:</Label>
                <Select value={selectedCourseId} onValueChange={setSelectedCourseId}>
                  <SelectTrigger className="w-64">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {courses.map((course) => (
                      <SelectItem key={course.id} value={course.id}>{course.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Modules List */}
        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </div>
        ) : modules.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <BookOpen className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Modules Yet</h3>
              <p className="text-muted-foreground mb-4">Start by creating your first module.</p>
            </CardContent>
          </Card>
        ) : (
          <Accordion type="multiple" className="space-y-4">
            {modules.map((module, index) => (
              <AccordionItem key={module.id} value={module.id} className="border rounded-lg px-4">
                <AccordionTrigger className="hover:no-underline py-4">
                  <div className="flex items-center gap-4 flex-1 text-left">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <span className="font-bold text-primary">{index + 1}</span>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold">{module.title}</h3>
                        <Badge variant={module.is_published ? "default" : "secondary"}>
                          {module.is_published ? "Published" : "Draft"}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {module.lessons.length} lesson{module.lessons.length !== 1 ? "s" : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      <Button size="icon" variant="ghost" onClick={() => openEditModule(module)}>
                        <Edit2 className="w-4 h-4" />
                      </Button>
                      <Button size="icon" variant="ghost" className="text-destructive" onClick={() => deleteModule(module.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="pb-4">
                  <div className="space-y-2 pl-14">
                    {module.lessons.map((lesson, lessonIndex) => (
                      <div
                        key={lesson.id}
                        className="flex items-center justify-between p-3 rounded-lg border bg-muted/30"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm">
                            {lessonIndex + 1}
                          </div>
                          <div>
                            <p className="font-medium text-sm flex items-center gap-2">
                              {lesson.title}
                              {!lesson.is_published && (
                                <Badge variant="outline" className="text-xs">Draft</Badge>
                              )}
                            </p>
                            <div className="flex items-center gap-3 text-xs text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {lesson.duration_minutes} min
                              </span>
                              {lesson.video_url && (
                                <span className="flex items-center gap-1">
                                  <Play className="w-3 h-3" />
                                  Video
                                </span>
                              )}
                              {lesson.content && (
                                <span className="flex items-center gap-1">
                                  <FileText className="w-3 h-3" />
                                  Content
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button size="icon" variant="ghost" onClick={() => openEditLesson(lesson, module.id)}>
                            <Edit2 className="w-4 h-4" />
                          </Button>
                          <Button size="icon" variant="ghost" className="text-destructive" onClick={() => deleteLesson(lesson.id)}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                    <Button variant="outline" size="sm" className="w-full mt-2" onClick={() => openAddLesson(module.id)}>
                      <Plus className="w-4 h-4 mr-2" />
                      Add Lesson
                    </Button>
                  </div>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        )}

        {/* Lesson Dialog */}
        <Dialog open={isLessonDialogOpen} onOpenChange={setIsLessonDialogOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editingLesson ? "Edit Lesson" : "Add New Lesson"}</DialogTitle>
              <DialogDescription>Create lesson content for this module</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto">
              <div className="space-y-2">
                <Label>Title</Label>
                <Input
                  value={lessonForm.title}
                  onChange={(e) => setLessonForm(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g., Variables and Data Types"
                />
              </div>
              <div className="space-y-2">
                <Label>Duration (minutes)</Label>
                <Input
                  type="number"
                  value={lessonForm.duration_minutes}
                  onChange={(e) => setLessonForm(prev => ({ ...prev, duration_minutes: parseInt(e.target.value) || 0 }))}
                />
              </div>
              
              {/* Video Upload Section */}
              <div className="space-y-2">
                <Label>Lesson Video</Label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/*"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                
                {!videoFile && !lessonForm.video_url ? (
                  <div 
                    className="border-2 border-dashed rounded-lg p-6 text-center cursor-pointer hover:border-primary transition-colors"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
                    <p className="text-sm font-medium">Click to upload video</p>
                    <p className="text-xs text-muted-foreground mt-1">MP4, WebM, MOV up to 500MB</p>
                  </div>
                ) : (
                  <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Video className="w-5 h-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {videoFile ? videoFile.name : "Current video"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {videoFile 
                          ? `${(videoFile.size / (1024 * 1024)).toFixed(2)} MB` 
                          : "Video uploaded"}
                      </p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={removeVideo}>
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                )}
                
                {isUploading && (
                  <div className="mt-2">
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-primary transition-all duration-300"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">Uploading... {uploadProgress}%</p>
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <Label>Content</Label>
                <Textarea
                  value={lessonForm.content}
                  onChange={(e) => setLessonForm(prev => ({ ...prev, content: e.target.value }))}
                  placeholder="Lesson content or notes..."
                  rows={6}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label>Published</Label>
                <Switch
                  checked={lessonForm.is_published}
                  onCheckedChange={(checked) => setLessonForm(prev => ({ ...prev, is_published: checked }))}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsLessonDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleSaveLesson}>{editingLesson ? "Update" : "Create"}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
};

export default TeacherModules;
