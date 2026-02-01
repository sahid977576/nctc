import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Download, CreditCard, Award, QrCode, Barcode, Image as ImageIcon } from "lucide-react";
import { format } from "date-fns";
import { generateTeacherIDCard } from "@/lib/generateTeacherIDCard";
import { generateTeacherAuthorizationCertificate } from "@/lib/generateTeacherAuthorizationCertificate";
import TeacherIDCardPreview from "@/components/admin/TeacherIDCardPreview";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

const TeacherDocuments = () => {
  const { profile, user } = useAuth();
  const [isGeneratingID, setIsGeneratingID] = useState(false);
  const [isGeneratingCert, setIsGeneratingCert] = useState(false);
  const [certStyle, setCertStyle] = useState<"classic" | "modern" | "elegant" | "formal">("classic");
  const [assignedCourses, setAssignedCourses] = useState<string[]>([]);

  useEffect(() => {
    const fetchCourses = async () => {
      if (!profile?.id) return;
      
      const { data } = await supabase
        .from("courses")
        .select("title")
        .eq("teacher_id", profile.id)
        .eq("is_active", true);

      if (data) {
        setAssignedCourses(data.map(c => c.title));
      }
    };

    fetchCourses();
  }, [profile?.id]);

  const generateEmployeeId = () => {
    if (profile?.username) {
      return `NCTC-FAC-${profile.username.toUpperCase()}`;
    }
    return `NCTC-FAC-${profile?.id?.slice(0, 8).toUpperCase() || "000"}`;
  };

  const generateCertNumber = () => {
    const year = new Date().getFullYear();
    const id = profile?.id?.slice(0, 6).toUpperCase() || "000000";
    return `NCTC-AUTH-${year}-${id}`;
  };

  const handleDownloadIDCard = async () => {
    if (!profile) return;
    setIsGeneratingID(true);
    
    try {
      const currentYear = new Date().getFullYear();
      await generateTeacherIDCard({
        teacherName: profile.full_name,
        employeeId: generateEmployeeId(),
        designation: "Faculty",
        email: profile.email || undefined,
        phone: profile.phone || undefined,
        photoUrl: profile.avatar_url || undefined,
        validFrom: `Jan ${currentYear}`,
        validUntil: `Dec ${currentYear + 1}`,
      });
    } finally {
      setIsGeneratingID(false);
    }
  };

  const handleDownloadCertificate = async () => {
    if (!profile) return;
    setIsGeneratingCert(true);
    
    try {
      await generateTeacherAuthorizationCertificate({
        teacherName: profile.full_name,
        employeeId: generateEmployeeId(),
        designation: "Faculty",
        specialization: assignedCourses.length > 0 ? assignedCourses[0] : "Computer Education",
        photoUrl: profile.avatar_url || undefined,
        dateOfJoining: profile.created_at,
        issueDate: new Date().toISOString(),
        certificateNumber: generateCertNumber(),
        coursesAssigned: assignedCourses.length > 0 ? assignedCourses : undefined,
      }, certStyle);
    } finally {
      setIsGeneratingCert(false);
    }
  };

  return (
    <DashboardLayout role="teacher" userName={profile?.full_name || "Teacher"}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-display font-bold">My Documents</h1>
          <p className="text-muted-foreground">Download your official ID card and authorization certificate</p>
        </div>

        <Tabs defaultValue="idcard" className="space-y-6">
          <TabsList className="grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="idcard" className="gap-2">
              <CreditCard className="w-4 h-4" />
              ID Card
            </TabsTrigger>
            <TabsTrigger value="certificate" className="gap-2">
              <Award className="w-4 h-4" />
              Certificate
            </TabsTrigger>
          </TabsList>

          {/* ID Card Tab */}
          <TabsContent value="idcard" className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              {/* Preview Card */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CreditCard className="w-5 h-5" />
                    Faculty ID Card Preview
                  </CardTitle>
                  <CardDescription>
                    Your official faculty identity card with QR code and barcode
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex justify-center">
                  <TeacherIDCardPreview
                    teacherName={profile?.full_name || "Teacher Name"}
                    employeeId={generateEmployeeId()}
                    designation="Faculty"
                    email={profile?.email || undefined}
                    phone={profile?.phone || undefined}
                    photoUrl={profile?.avatar_url || undefined}
                    validFrom={`Jan ${new Date().getFullYear()}`}
                    validUntil={`Dec ${new Date().getFullYear() + 1}`}
                  />
                </CardContent>
              </Card>

              {/* Details Card */}
              <Card>
                <CardHeader>
                  <CardTitle>ID Card Features</CardTitle>
                  <CardDescription>Your ID card includes the following</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-lg">
                      <ImageIcon className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">Profile Photo</p>
                      <p className="text-sm text-muted-foreground">Passport-size cropped photo</p>
                    </div>
                    <Badge variant={profile?.avatar_url ? "default" : "secondary"}>
                      {profile?.avatar_url ? "Added" : "Missing"}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-lg">
                      <QrCode className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">QR Code</p>
                      <p className="text-sm text-muted-foreground">Scannable verification link</p>
                    </div>
                    <Badge>Included</Badge>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-lg">
                      <Barcode className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">Barcode</p>
                      <p className="text-sm text-muted-foreground">Employee ID encoded barcode</p>
                    </div>
                    <Badge>Included</Badge>
                  </div>

                  {!profile?.avatar_url && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
                      💡 Upload a profile photo for a complete ID card. Go to your Profile page to add one.
                    </div>
                  )}

                  <Button 
                    className="w-full mt-4" 
                    onClick={handleDownloadIDCard}
                    disabled={isGeneratingID}
                  >
                    <Download className="w-4 h-4 mr-2" />
                    {isGeneratingID ? "Generating..." : "Download ID Card PDF"}
                  </Button>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Certificate Tab */}
          <TabsContent value="certificate" className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              {/* Style Selection Card */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Award className="w-5 h-5" />
                    Authorization Certificate
                  </CardTitle>
                  <CardDescription>
                    Official certificate proving your faculty authorization
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <label className="text-sm font-medium mb-2 block">Select Certificate Style</label>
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

                  {/* Style Preview */}
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: "classic", color: "bg-amber-100 border-amber-400", label: "Classic" },
                      { id: "modern", color: "bg-blue-900 border-yellow-400", label: "Modern" },
                      { id: "elegant", color: "bg-slate-800 border-yellow-400", label: "Elegant" },
                      { id: "formal", color: "bg-gray-200 border-gray-500", label: "Formal" },
                    ].map((style) => (
                      <button
                        key={style.id}
                        onClick={() => setCertStyle(style.id as any)}
                        className={`p-3 rounded-lg border-2 transition-all ${style.color} ${
                          certStyle === style.id ? "ring-2 ring-primary ring-offset-2" : ""
                        }`}
                      >
                        <span className={`text-xs font-medium ${
                          ["modern", "elegant"].includes(style.id) ? "text-white" : "text-gray-800"
                        }`}>
                          {style.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Certificate Info Card */}
              <Card>
                <CardHeader>
                  <CardTitle>Certificate Details</CardTitle>
                  <CardDescription>Information included in your certificate</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-3">
                    <Avatar className="w-12 h-12">
                      <AvatarImage src={profile?.avatar_url || ""} />
                      <AvatarFallback>{profile?.full_name?.charAt(0) || "T"}</AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium">{profile?.full_name}</p>
                      <p className="text-sm text-muted-foreground">Faculty</p>
                    </div>
                  </div>

                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between py-2 border-b">
                      <span className="text-muted-foreground">Employee ID</span>
                      <span className="font-mono">{generateEmployeeId()}</span>
                    </div>
                    <div className="flex justify-between py-2 border-b">
                      <span className="text-muted-foreground">Certificate No.</span>
                      <span className="font-mono">{generateCertNumber()}</span>
                    </div>
                    <div className="flex justify-between py-2 border-b">
                      <span className="text-muted-foreground">Issue Date</span>
                      <span>{format(new Date(), "dd MMM yyyy")}</span>
                    </div>
                    {assignedCourses.length > 0 && (
                      <div className="py-2">
                        <span className="text-muted-foreground">Assigned Courses</span>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {assignedCourses.slice(0, 3).map((course, i) => (
                            <Badge key={i} variant="secondary" className="text-xs">
                              {course}
                            </Badge>
                          ))}
                          {assignedCourses.length > 3 && (
                            <Badge variant="outline" className="text-xs">
                              +{assignedCourses.length - 3} more
                            </Badge>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted p-3 rounded-lg">
                    <QrCode className="w-4 h-4" />
                    Includes QR code and barcode for verification
                  </div>

                  <Button 
                    className="w-full" 
                    onClick={handleDownloadCertificate}
                    disabled={isGeneratingCert}
                  >
                    <Download className="w-4 h-4 mr-2" />
                    {isGeneratingCert ? "Generating..." : "Download Certificate PDF"}
                  </Button>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default TeacherDocuments;
