import { useState, useEffect } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  Search, CheckCircle, XCircle, User, Hash, BookOpen, ArrowLeft, Shield, 
  UserCheck, Briefcase, Calendar, GraduationCap, Mail, Phone
} from "lucide-react";
import { format } from "date-fns";
import QRScanner from "@/components/verification/QRScanner";
import SEOHead from "@/components/SEOHead";

interface TeacherData {
  id: string;
  full_name: string;
  employee_id: string;
  avatar_url: string | null;
  email: string | null;
  phone: string | null;
  bio: string | null;
  teacher_message: string | null;
  created_at: string;
  courses: { id: string; title: string; is_active: boolean }[];
}

const VerifyTeacher = () => {
  const [searchParams] = useSearchParams();
  const initialEmpId = searchParams.get("emp") || searchParams.get("employee_id") || "";
  
  const [employeeId, setEmployeeId] = useState(initialEmpId);
  const [teacherData, setTeacherData] = useState<TeacherData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [instituteEmail, setInstituteEmail] = useState("nctcon6@gmail.com");

  // Fetch institute email from settings
  useEffect(() => {
    const fetchEmail = async () => {
      const { data } = await supabase
        .from("payment_settings")
        .select("setting_value")
        .eq("setting_key", "institute_email")
        .maybeSingle();
      if (data?.setting_value) {
        setInstituteEmail(data.setting_value);
      }
    };
    fetchEmail();
  }, []);

  const searchTeacher = async (empId: string) => {
    if (!empId.trim()) {
      setError("Please enter an employee ID");
      return;
    }

    setIsLoading(true);
    setError(null);
    setHasSearched(true);

    try {
      // First get the profile by employee_id
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id, user_id, full_name, employee_id, avatar_url, email, phone, bio, teacher_message, created_at")
        .eq("employee_id", empId.trim().toUpperCase())
        .maybeSingle();

      if (profileError) throw profileError;

      if (profileData) {
        // Verify this user has teacher role
        const { data: roleData } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", profileData.user_id)
          .eq("role", "teacher")
          .maybeSingle();

        if (!roleData) {
          setTeacherData(null);
          setError("No teacher found with this employee ID");
          return;
        }

        // Fetch courses taught by this teacher
        const { data: coursesData } = await supabase
          .from("courses")
          .select("id, title, is_active")
          .eq("teacher_id", profileData.id);

        setTeacherData({
          id: profileData.id,
          full_name: profileData.full_name,
          employee_id: profileData.employee_id || "",
          avatar_url: profileData.avatar_url,
          email: profileData.email,
          phone: profileData.phone,
          bio: profileData.bio,
          teacher_message: profileData.teacher_message,
          created_at: profileData.created_at,
          courses: coursesData || []
        });

        // Send verification notification
        try {
          await supabase.functions.invoke("send-verification-notification", {
            body: {
              type: "teacher",
              documentNumber: profileData.employee_id,
              studentName: profileData.full_name,
              courseName: coursesData?.map(c => c.title).join(", "),
              verifiedAt: new Date().toISOString(),
            },
          });
        } catch (err) {
          console.error("Failed to send verification notification:", err);
        }
      } else {
        setTeacherData(null);
        setError("No teacher found with this employee ID");
      }
    } catch (err: any) {
      console.error("Verification error:", err);
      setError("An error occurred during verification");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerify = () => searchTeacher(employeeId);

  // Auto-verify if employee ID is in URL
  useEffect(() => {
    if (initialEmpId) {
      searchTeacher(initialEmpId);
    }
  }, []);

  // JSON-LD for Teacher Verification page
  const verifyTeacherJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "name": "Teacher Verification - NCTC",
    "description": "Verify faculty employment status at National Computer Training Centre",
    "url": "https://nctc.lovable.app/verify-teacher",
    "mainEntity": {
      "@type": "Service",
      "name": "Faculty Verification Service",
      "description": "Online verification of teacher identity cards and employment status",
      "provider": {
        "@type": "EducationalOrganization",
        "name": "NCTC - National Computer Training Centre",
        "url": "https://nctc.lovable.app"
      },
      "serviceType": "Employment Verification",
      "areaServed": "IN"
    }
  };

  return (
    <>
      <SEOHead
        title="Verify Teacher ID - NCTC | Faculty Employment Verification Portal"
        description="Verify NCTC faculty employment status instantly. Enter employee ID or scan QR code to authenticate teacher credentials issued by National Computer Training Centre. Free verification."
        keywords="verify teacher ID, NCTC faculty verification, teacher ID check, employee verification, faculty identity verification, NCTC employee ID, teacher credentials"
        canonicalPath="/verify-teacher"
        jsonLd={verifyTeacherJsonLd}
      />
      <div className="min-h-screen bg-gradient-to-br from-background via-muted/30 to-background overflow-hidden">
        {/* Animated Background Elements */}
        <div className="fixed inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-20 left-10 w-64 h-64 bg-primary/5 rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-20 right-10 w-96 h-96 bg-teacher-primary/5 rounded-full blur-3xl animate-pulse delay-1000" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gradient-to-r from-primary/3 to-teacher-secondary/3 rounded-full blur-3xl animate-spin-slow" style={{ animationDuration: '60s' }} />
        </div>

        {/* Header */}
        <header className="border-b bg-background/80 backdrop-blur-md sticky top-0 z-50">
          <div className="container mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <Link to="/" className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors group">
                <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                <span>Back to Home</span>
              </Link>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <UserCheck className="w-5 h-5 text-teacher-primary" />
                  <div className="absolute -top-1 -right-1 w-2 h-2 bg-green-500 rounded-full animate-ping" />
                  <div className="absolute -top-1 -right-1 w-2 h-2 bg-green-500 rounded-full" />
                </div>
                <span className="font-semibold">NCTC Teacher Verification</span>
              </div>
            </div>
          </div>
        </header>

        <div className="container mx-auto px-4 py-12 relative z-10">
          <div className="max-w-xl mx-auto space-y-8">
            {/* Title with Animation */}
            <div className="text-center space-y-4 animate-fade-in">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-teacher-primary to-teacher-secondary shadow-lg shadow-teacher-primary/30 mb-4">
                <UserCheck className="w-10 h-10 text-primary-foreground" />
              </div>
              <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-teacher-primary to-teacher-secondary bg-clip-text text-transparent">
                Verify Teacher
              </h1>
              <p className="text-muted-foreground max-w-md mx-auto">
                Enter a faculty member's employee ID to verify their status and view their profile
              </p>
            </div>

            {/* Search Card */}
            <Card className="shadow-xl border-0 bg-card/80 backdrop-blur-sm animate-scale-in overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-teacher-primary/5 to-transparent pointer-events-none" />
              <CardHeader className="relative">
                <CardTitle className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-teacher-primary/10">
                    <Search className="w-5 h-5 text-teacher-primary" />
                  </div>
                  Teacher Lookup
                </CardTitle>
                <CardDescription>
                  Enter the employee ID from the teacher's ID card or authorization certificate
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 relative">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Input
                      placeholder="Enter Employee ID (e.g., NCTC-EMP-2026-1001)"
                      value={employeeId}
                      onChange={(e) => setEmployeeId(e.target.value.toUpperCase())}
                      onKeyDown={(e) => e.key === "Enter" && handleVerify()}
                      className="pr-12 h-12 text-base transition-all focus:ring-2 focus:ring-teacher-primary/50"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      <Briefcase className="w-5 h-5 text-muted-foreground/50" />
                    </div>
                  </div>
                  <Button 
                    onClick={handleVerify} 
                    disabled={isLoading}
                    className="h-12 px-6 bg-gradient-to-r from-teacher-primary to-teacher-secondary hover:opacity-90 transition-opacity"
                  >
                    {isLoading ? (
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
                    ) : (
                      <Search className="w-5 h-5" />
                    )}
                  </Button>
                </div>
                <div className="flex justify-center">
                  <QRScanner 
                    onScanSuccess={(value) => {
                      setEmployeeId(value.toUpperCase());
                      searchTeacher(value);
                    }}
                    buttonClassName="h-10 bg-teacher-primary/10 hover:bg-teacher-primary/20 text-teacher-primary border-teacher-primary/30"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Results */}
            {hasSearched && !isLoading && (
              <div className="animate-fade-in">
                {teacherData ? (
                  <Card className="border-0 shadow-2xl overflow-hidden">
                    {/* Success Header */}
                    <div className="bg-gradient-to-r from-green-500 to-emerald-600 px-6 py-5">
                      <div className="flex items-center justify-center gap-3 text-white">
                        <div className="p-2 rounded-full bg-white/20 backdrop-blur-sm">
                          <CheckCircle className="w-6 h-6" />
                        </div>
                        <div className="text-center">
                          <h3 className="text-xl font-bold">Teacher Verified</h3>
                          <p className="text-sm text-white/80">This faculty member is registered with NCTC</p>
                        </div>
                      </div>
                    </div>

                    <CardContent className="pt-6 pb-8">
                      {/* Teacher Profile */}
                      <div className="flex flex-col items-center mb-8">
                        <div className="relative mb-4">
                          <Avatar className="w-28 h-28 border-4 border-background shadow-xl">
                            <AvatarImage src={teacherData.avatar_url || undefined} alt={teacherData.full_name} />
                            <AvatarFallback className="text-3xl bg-gradient-to-br from-teacher-primary to-teacher-secondary text-white">
                              {teacherData.full_name.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="absolute -bottom-2 -right-2 p-1.5 rounded-full bg-green-500 border-2 border-background">
                            <CheckCircle className="w-4 h-4 text-white" />
                          </div>
                        </div>
                        <h2 className="text-2xl font-bold text-center">{teacherData.full_name}</h2>
                        <Badge variant="secondary" className="mt-2 bg-teacher-primary/10 text-teacher-primary border-0">
                          <UserCheck className="w-3 h-3 mr-1" />
                          Verified Faculty
                        </Badge>
                      </div>

                      {/* Details Grid */}
                      <div className="grid gap-4 mb-6">
                        {/* Employee ID */}
                        <div className="p-4 rounded-xl bg-gradient-to-r from-teacher-primary/5 to-teacher-secondary/5 border border-teacher-primary/20">
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-teacher-primary/10">
                              <Hash className="w-5 h-5 text-teacher-primary" />
                            </div>
                            <div>
                              <p className="text-xs text-muted-foreground uppercase tracking-wider">Employee ID</p>
                              <p className="font-mono font-bold text-lg text-teacher-primary">{teacherData.employee_id}</p>
                            </div>
                          </div>
                        </div>

                        {/* Contact Info */}
                        <div className="grid sm:grid-cols-2 gap-4">
                          {teacherData.email && (
                            <div className="p-4 rounded-xl bg-muted/50 flex items-center gap-3">
                              <div className="p-2 rounded-lg bg-blue-500/10">
                                <Mail className="w-4 h-4 text-blue-500" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs text-muted-foreground">Email</p>
                                <p className="font-medium truncate">{teacherData.email}</p>
                              </div>
                            </div>
                          )}
                          {teacherData.phone && (
                            <div className="p-4 rounded-xl bg-muted/50 flex items-center gap-3">
                              <div className="p-2 rounded-lg bg-green-500/10">
                                <Phone className="w-4 h-4 text-green-500" />
                              </div>
                              <div>
                                <p className="text-xs text-muted-foreground">Phone</p>
                                <p className="font-medium">{teacherData.phone}</p>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Joined Date */}
                        <div className="p-4 rounded-xl bg-muted/50 flex items-center gap-3">
                          <div className="p-2 rounded-lg bg-amber-500/10">
                            <Calendar className="w-4 h-4 text-amber-500" />
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Joined NCTC</p>
                            <p className="font-medium">{format(new Date(teacherData.created_at), "MMMM d, yyyy")}</p>
                          </div>
                        </div>

                        {/* Bio */}
                        {teacherData.bio && (
                          <div className="p-4 rounded-xl bg-muted/50">
                            <p className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
                              <User className="w-3 h-3" /> About
                            </p>
                            <p className="text-sm leading-relaxed">{teacherData.bio}</p>
                          </div>
                        )}

                        {/* Courses Taught */}
                        {teacherData.courses.length > 0 && (
                          <div className="p-4 rounded-xl bg-muted/50">
                            <p className="text-xs text-muted-foreground mb-3 flex items-center gap-1">
                              <BookOpen className="w-3 h-3" /> Courses Teaching
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {teacherData.courses.map((course) => (
                                <Badge 
                                  key={course.id} 
                                  variant={course.is_active ? "default" : "secondary"}
                                  className="gap-1"
                                >
                                  <GraduationCap className="w-3 h-3" />
                                  {course.title}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Message from Teacher */}
                      {teacherData.teacher_message && (
                        <div className="p-4 rounded-xl bg-gradient-to-r from-teacher-primary/5 to-teacher-secondary/5 border border-teacher-primary/20">
                          <p className="text-xs text-muted-foreground mb-2">Message from Teacher</p>
                          <p className="text-sm italic">"{teacherData.teacher_message}"</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ) : error ? (
                  <Card className="border-destructive/50 bg-destructive/5 shadow-xl animate-fade-in">
                    <CardContent className="pt-6 pb-8">
                      <div className="flex flex-col items-center text-center">
                        <div className="w-16 h-16 rounded-full bg-destructive/20 flex items-center justify-center mb-4">
                          <XCircle className="w-8 h-8 text-destructive" />
                        </div>
                        <h3 className="font-semibold text-xl text-destructive mb-2">Verification Failed</h3>
                        <p className="text-muted-foreground max-w-sm">{error}</p>
                        <Button 
                          variant="outline" 
                          className="mt-4"
                          onClick={() => {
                            setEmployeeId("");
                            setError(null);
                            setHasSearched(false);
                          }}
                        >
                          Try Again
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ) : null}
              </div>
            )}

            {/* Info Card */}
            <Card className="bg-muted/30 border-0 backdrop-blur-sm animate-fade-in">
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <div className="p-3 rounded-xl bg-primary/10 shrink-0">
                    <Shield className="w-6 h-6 text-primary" />
                  </div>
                  <div className="text-sm text-muted-foreground space-y-2">
                    <p className="font-medium text-foreground">About Teacher Verification</p>
                    <p>
                      This verification system allows you to confirm the employment status of NCTC faculty members.
                      Enter the employee ID printed on the teacher's ID card or authorization certificate, or scan the QR code.
                    </p>
                    <p>
                      Need help? Contact us at{" "}
                      <a href={`mailto:${instituteEmail}`} className="text-primary hover:underline font-medium">
                        {instituteEmail}
                      </a>
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Link to unified portal */}
            <div className="text-center animate-fade-in">
              <Link 
                to="/verify?tab=teacher" 
                className="text-sm text-muted-foreground hover:text-primary transition-colors inline-flex items-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                Go to unified verification portal
              </Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default VerifyTeacher;
