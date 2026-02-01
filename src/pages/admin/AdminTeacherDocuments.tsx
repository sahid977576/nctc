import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Download, CreditCard, Award, Users, Loader2, Check, ImageIcon } from "lucide-react";
import { generateTeacherIDCard } from "@/lib/generateTeacherIDCard";
import { generateTeacherAuthorizationCertificate } from "@/lib/generateTeacherAuthorizationCertificate";
import TeacherIDCardPreview from "@/components/admin/TeacherIDCardPreview";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

interface Teacher {
  id: string;
  user_id: string;
  full_name: string;
  username: string;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  created_at: string;
  courses: string[];
}

const AdminTeacherDocuments = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [selectedTeachers, setSelectedTeachers] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [documentType, setDocumentType] = useState<"id" | "certificate">("id");
  const [certStyle, setCertStyle] = useState<"classic" | "modern" | "elegant" | "formal">("classic");
  const [previewTeacher, setPreviewTeacher] = useState<Teacher | null>(null);

  useEffect(() => {
    fetchTeachers();
  }, []);

  const fetchTeachers = async () => {
    setIsLoading(true);
    try {
      // Get teacher user_ids
      const { data: teacherRoles } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "teacher");

      if (!teacherRoles || teacherRoles.length === 0) {
        setTeachers([]);
        return;
      }

      const teacherUserIds = teacherRoles.map(r => r.user_id);

      // Get profiles
      const { data: profiles } = await supabase
        .from("profiles")
        .select("*")
        .in("user_id", teacherUserIds);

      if (!profiles) {
        setTeachers([]);
        return;
      }

      // Get courses for each teacher
      const teachersWithCourses: Teacher[] = await Promise.all(
        profiles.map(async (p) => {
          const { data: courses } = await supabase
            .from("courses")
            .select("title")
            .eq("teacher_id", p.id)
            .eq("is_active", true);

          return {
            id: p.id,
            user_id: p.user_id,
            full_name: p.full_name,
            username: p.username,
            email: p.email,
            phone: p.phone,
            avatar_url: p.avatar_url,
            created_at: p.created_at,
            courses: courses?.map(c => c.title) || [],
          };
        })
      );

      setTeachers(teachersWithCourses);
    } catch (error) {
      console.error("Failed to fetch teachers:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const generateEmployeeId = (teacher: Teacher) => {
    return `NCTC-FAC-${teacher.username.toUpperCase()}`;
  };

  const generateCertNumber = (teacher: Teacher) => {
    const year = new Date().getFullYear();
    const id = teacher.id.slice(0, 6).toUpperCase();
    return `NCTC-AUTH-${year}-${id}`;
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedTeachers(teachers.map(t => t.id));
    } else {
      setSelectedTeachers([]);
    }
  };

  const handleSelectTeacher = (teacherId: string, checked: boolean) => {
    if (checked) {
      setSelectedTeachers([...selectedTeachers, teacherId]);
    } else {
      setSelectedTeachers(selectedTeachers.filter(id => id !== teacherId));
    }
  };

  const handleGenerateDocuments = async () => {
    if (selectedTeachers.length === 0) {
      toast({
        variant: "destructive",
        title: "No teachers selected",
        description: "Please select at least one teacher to generate documents.",
      });
      return;
    }

    setIsGenerating(true);
    try {
      const selectedTeacherData = teachers.filter(t => selectedTeachers.includes(t.id));
      
      for (const teacher of selectedTeacherData) {
        const currentYear = new Date().getFullYear();
        
        if (documentType === "id") {
          await generateTeacherIDCard({
            teacherName: teacher.full_name,
            employeeId: generateEmployeeId(teacher),
            designation: "Faculty",
            email: teacher.email || undefined,
            phone: teacher.phone || undefined,
            photoUrl: teacher.avatar_url || undefined,
            validFrom: `Jan ${currentYear}`,
            validUntil: `Dec ${currentYear + 1}`,
          });
        } else {
          await generateTeacherAuthorizationCertificate({
            teacherName: teacher.full_name,
            employeeId: generateEmployeeId(teacher),
            designation: "Faculty",
            specialization: teacher.courses.length > 0 ? teacher.courses[0] : "Computer Education",
            photoUrl: teacher.avatar_url || undefined,
            dateOfJoining: teacher.created_at,
            issueDate: new Date().toISOString(),
            certificateNumber: generateCertNumber(teacher),
            coursesAssigned: teacher.courses.length > 0 ? teacher.courses : undefined,
          }, certStyle);
        }

        // Small delay to prevent browser issues with multiple downloads
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      toast({
        title: "Documents Generated",
        description: `Successfully generated ${selectedTeacherData.length} ${documentType === "id" ? "ID card(s)" : "certificate(s)"}.`,
      });
    } catch (error) {
      console.error("Failed to generate documents:", error);
      toast({
        variant: "destructive",
        title: "Generation Failed",
        description: "Failed to generate some documents. Please try again.",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Admin"}>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold">Teacher Documents</h1>
            <p className="text-muted-foreground">Generate ID cards and authorization certificates for teachers</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="gap-1">
              <Users className="w-4 h-4" />
              {teachers.length} Teachers
            </Badge>
          </div>
        </div>

        {/* Controls */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Document Generation</CardTitle>
            <CardDescription>Select document type and teachers to generate</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1">
                <label className="text-sm font-medium mb-2 block">Document Type</label>
                <Select value={documentType} onValueChange={(v: any) => setDocumentType(v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="id">
                      <div className="flex items-center gap-2">
                        <CreditCard className="w-4 h-4" />
                        Faculty ID Card
                      </div>
                    </SelectItem>
                    <SelectItem value="certificate">
                      <div className="flex items-center gap-2">
                        <Award className="w-4 h-4" />
                        Authorization Certificate
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {documentType === "certificate" && (
                <div className="flex-1">
                  <label className="text-sm font-medium mb-2 block">Certificate Style</label>
                  <Select value={certStyle} onValueChange={(v: any) => setCertStyle(v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="classic">Classic (Cream & Gold)</SelectItem>
                      <SelectItem value="modern">Modern (Blue & Gold)</SelectItem>
                      <SelectItem value="elegant">Elegant (Dark Blue)</SelectItem>
                      <SelectItem value="formal">Formal (Gray)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="flex items-end">
                <Button
                  onClick={handleGenerateDocuments}
                  disabled={isGenerating || selectedTeachers.length === 0}
                  className="gap-2"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      Generate ({selectedTeachers.length})
                    </>
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid md:grid-cols-3 gap-6">
          {/* Teacher List */}
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle className="text-lg">Select Teachers</CardTitle>
              <CardDescription>
                {selectedTeachers.length} of {teachers.length} selected
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                </div>
              ) : teachers.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No teachers found
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">
                        <Checkbox
                          checked={selectedTeachers.length === teachers.length && teachers.length > 0}
                          onCheckedChange={handleSelectAll}
                        />
                      </TableHead>
                      <TableHead>Teacher</TableHead>
                      <TableHead>Photo</TableHead>
                      <TableHead>Courses</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {teachers.map((teacher) => (
                      <TableRow key={teacher.id}>
                        <TableCell>
                          <Checkbox
                            checked={selectedTeachers.includes(teacher.id)}
                            onCheckedChange={(checked) => handleSelectTeacher(teacher.id, !!checked)}
                          />
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="w-10 h-10">
                              <AvatarImage src={teacher.avatar_url || ""} />
                              <AvatarFallback>{teacher.full_name.charAt(0)}</AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="font-medium">{teacher.full_name}</p>
                              <p className="text-sm text-muted-foreground">{teacher.email}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {teacher.avatar_url ? (
                            <Badge variant="default" className="gap-1">
                              <Check className="w-3 h-3" />
                              Added
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="gap-1">
                              <ImageIcon className="w-3 h-3" />
                              Missing
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {teacher.courses.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {teacher.courses.slice(0, 2).map((course, i) => (
                                <Badge key={i} variant="outline" className="text-xs">
                                  {course.length > 15 ? course.slice(0, 15) + "..." : course}
                                </Badge>
                              ))}
                              {teacher.courses.length > 2 && (
                                <Badge variant="outline" className="text-xs">
                                  +{teacher.courses.length - 2}
                                </Badge>
                              )}
                            </div>
                          ) : (
                            <span className="text-sm text-muted-foreground">No courses</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setPreviewTeacher(teacher)}
                          >
                            Preview
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* Preview */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Preview</CardTitle>
              <CardDescription>
                {previewTeacher ? previewTeacher.full_name : "Select a teacher to preview"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {previewTeacher ? (
                <div className="space-y-4">
                  <TeacherIDCardPreview
                    teacherName={previewTeacher.full_name}
                    employeeId={generateEmployeeId(previewTeacher)}
                    designation="Faculty"
                    email={previewTeacher.email || undefined}
                    phone={previewTeacher.phone || undefined}
                    photoUrl={previewTeacher.avatar_url || undefined}
                    validFrom={`Jan ${new Date().getFullYear()}`}
                    validUntil={`Dec ${new Date().getFullYear() + 1}`}
                  />
                  <p className="text-xs text-muted-foreground text-center">
                    ID Card Preview
                  </p>
                </div>
              ) : (
                <div className="flex items-center justify-center h-48 text-muted-foreground">
                  Click "Preview" on a teacher to see their ID card
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default AdminTeacherDocuments;
