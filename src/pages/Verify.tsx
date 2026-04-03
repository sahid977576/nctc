import { useState, useEffect } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  Award, Search, CheckCircle, XCircle, Calendar, BookOpen, User, 
  GraduationCap, ArrowLeft, Shield, FileText, Hash, IdCard, UserCheck,
  Briefcase, Mail, Phone
} from "lucide-react";
import { format } from "date-fns";
import QRScanner from "@/components/verification/QRScanner";
import SEOHead from "@/components/SEOHead";
import nctcLogo from "@/assets/nctc-logo.png";

// Certificate types and search
interface CertificateResult {
  id: string;
  certificate_number: string;
  issue_date: string;
  grade: string | null;
  final_score: number | null;
  status: string;
  revoked_at: string | null;
  revoked_reason: string | null;
  courses: { title: string; duration_months: number };
  profiles: { full_name: string; roll_number: string | null };
}

// Marksheet types and search
interface MarksheetResult {
  id: string;
  marksheet_number: string;
  score: number | null;
  total_marks: number | null;
  percentage: number | null;
  passed: boolean | null;
  submitted_at: string | null;
  graded_at: string | null;
  status: string;
  feedback: string | null;
  exam: { title: string; course: { title: string } };
  student: { full_name: string; roll_number: string | null; registration_number: string | null };
}

// Student types
interface StudentData {
  full_name: string;
  roll_number: string;
  registration_number: string | null;
  avatar_url: string | null;
  email: string | null;
  created_at: string;
  enrollments: { status: string; courses: { title: string } }[];
}

// Teacher types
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

const Verify = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<string>("certificate");
  
  // Certificate state
  const [certificateNumber, setCertificateNumber] = useState("");
  const [certificateResult, setCertificateResult] = useState<CertificateResult | null>(null);
  const [certificateSearching, setCertificateSearching] = useState(false);
  const [certificateNotFound, setCertificateNotFound] = useState(false);
  const [certificateSearched, setCertificateSearched] = useState(false);

  // Marksheet state
  const [marksheetNumber, setMarksheetNumber] = useState("");
  const [marksheetResult, setMarksheetResult] = useState<MarksheetResult | null>(null);
  const [marksheetSearching, setMarksheetSearching] = useState(false);
  const [marksheetNotFound, setMarksheetNotFound] = useState(false);
  const [marksheetSearched, setMarksheetSearched] = useState(false);

  // Student state
  const [rollNumber, setRollNumber] = useState("");
  const [studentResult, setStudentResult] = useState<StudentData | null>(null);
  const [studentSearching, setStudentSearching] = useState(false);
  const [studentError, setStudentError] = useState<string | null>(null);
  const [studentSearched, setStudentSearched] = useState(false);

  // Teacher state
  const [employeeId, setEmployeeId] = useState("");
  const [teacherResult, setTeacherResult] = useState<TeacherData | null>(null);
  const [teacherSearching, setTeacherSearching] = useState(false);
  const [teacherError, setTeacherError] = useState<string | null>(null);
  const [teacherSearched, setTeacherSearched] = useState(false);

  // Handle URL params
  useEffect(() => {
    const cert = searchParams.get("cert");
    const marksheet = searchParams.get("marksheet");
    const roll = searchParams.get("roll");
    const emp = searchParams.get("emp");
    const tab = searchParams.get("tab");

    if (cert) {
      setActiveTab("certificate");
      setCertificateNumber(cert);
      searchCertificate(cert);
    } else if (marksheet) {
      setActiveTab("marksheet");
      setMarksheetNumber(marksheet);
      searchMarksheet(marksheet);
    } else if (roll) {
      setActiveTab("student");
      setRollNumber(roll);
      searchStudent(roll);
    } else if (emp) {
      setActiveTab("teacher");
      setEmployeeId(emp);
      searchTeacher(emp);
    } else if (tab) {
      setActiveTab(tab);
    }
  }, [searchParams]);

  // Send verification notification
  const sendVerificationNotification = async (
    type: "certificate" | "marksheet" | "student" | "teacher",
    documentNumber: string,
    studentName: string,
    courseName?: string
  ) => {
    try {
      await supabase.functions.invoke("send-verification-notification", {
        body: {
          type,
          documentNumber,
          studentName,
          courseName,
          verifiedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error("Failed to send verification notification:", error);
    }
  };

  // Certificate search
  const searchCertificate = async (certNum: string) => {
    if (!certNum.trim()) return;
    setCertificateSearching(true);
    setCertificateNotFound(false);
    setCertificateResult(null);
    setCertificateSearched(true);

    try {
      const { data, error } = await supabase
        .from("certificates")
        .select(`
          id, certificate_number, issue_date, grade, final_score, status, revoked_at, revoked_reason,
          courses (title, duration_months),
          profiles:student_id (full_name, roll_number)
        `)
        .eq("certificate_number", certNum.trim().toUpperCase())
        .maybeSingle();

      if (error) throw error;
      if (data) {
        setCertificateResult(data as unknown as CertificateResult);
        // Send notification for successful verification
        sendVerificationNotification(
          "certificate",
          data.certificate_number,
          (data as any).profiles?.full_name || "Unknown",
          (data as any).courses?.title
        );
      } else {
        setCertificateNotFound(true);
      }
    } catch (error) {
      console.error("Error searching certificate:", error);
      setCertificateNotFound(true);
    } finally {
      setCertificateSearching(false);
    }
  };

  // Marksheet search
  const searchMarksheet = async (marksheetNum: string) => {
    if (!marksheetNum.trim()) return;
    setMarksheetSearching(true);
    setMarksheetNotFound(false);
    setMarksheetResult(null);
    setMarksheetSearched(true);

    try {
      const { data: submissionData, error } = await supabase
        .from("exam_submissions")
        .select("*")
        .eq("marksheet_number", marksheetNum.trim().toUpperCase())
        .eq("status", "graded")
        .maybeSingle();

      if (error) throw error;

      if (submissionData) {
        const [examRes, studentRes] = await Promise.all([
          supabase.from("exams").select("title, course_id").eq("id", submissionData.exam_id).single(),
          supabase.from("profiles").select("full_name, roll_number, registration_number").eq("id", submissionData.student_id).single()
        ]);

        let courseName = "";
        if (examRes.data?.course_id) {
          const { data: courseData } = await supabase
            .from("courses")
            .select("title")
            .eq("id", examRes.data.course_id)
            .single();
          courseName = courseData?.title || "";
        }

        const marksheetData = {
          ...submissionData,
          exam: { title: examRes.data?.title || "", course: { title: courseName } },
          student: studentRes.data || { full_name: "", roll_number: null, registration_number: null }
        } as MarksheetResult;
        
        setMarksheetResult(marksheetData);
        
        // Send notification for successful verification
        sendVerificationNotification(
          "marksheet",
          submissionData.marksheet_number || "",
          studentRes.data?.full_name || "Unknown",
          courseName
        );
      } else {
        setMarksheetNotFound(true);
      }
    } catch (error) {
      console.error("Error searching marksheet:", error);
      setMarksheetNotFound(true);
    } finally {
      setMarksheetSearching(false);
    }
  };

  // Student search
  const searchStudent = async (rollNum: string) => {
    if (!rollNum.trim()) {
      setStudentError("Please enter a roll number");
      return;
    }
    setStudentSearching(true);
    setStudentError(null);
    setStudentResult(null);
    setStudentSearched(true);

    try {
      // First get the profile by roll number
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id, user_id, full_name, roll_number, registration_number, avatar_url, email, created_at")
        .eq("roll_number", rollNum.trim())
        .maybeSingle();

      if (profileError) throw profileError;
      
      if (profileData) {
        // Fetch enrollments separately using user_id
        const { data: enrollmentsData } = await supabase
          .from("enrollments")
          .select("status, course_id")
          .eq("student_id", profileData.user_id);

        // Fetch course titles for each enrollment
        let enrollmentsWithCourses: { status: string; courses: { title: string } }[] = [];
        if (enrollmentsData && enrollmentsData.length > 0) {
          const courseIds = enrollmentsData.map(e => e.course_id);
          const { data: coursesData } = await supabase
            .from("courses")
            .select("id, title")
            .in("id", courseIds);
          
          enrollmentsWithCourses = enrollmentsData.map(enrollment => ({
            status: enrollment.status,
            courses: { title: coursesData?.find(c => c.id === enrollment.course_id)?.title || "" }
          }));
        }

        setStudentResult({
          full_name: profileData.full_name,
          roll_number: profileData.roll_number,
          registration_number: profileData.registration_number,
          avatar_url: profileData.avatar_url,
          email: profileData.email,
          created_at: profileData.created_at,
          enrollments: enrollmentsWithCourses
        });

        // Send notification for successful verification
        const courseNames = enrollmentsWithCourses.map(e => e.courses.title).filter(Boolean).join(", ");
        sendVerificationNotification(
          "student",
          profileData.roll_number || "",
          profileData.full_name,
          courseNames || undefined
        );
      } else {
        setStudentError("No student found with this roll number");
      }
    } catch (err: any) {
      console.error("Verification error:", err);
      setStudentError("An error occurred during verification");
    } finally {
      setStudentSearching(false);
    }
  };

  // Teacher search
  const searchTeacher = async (empId: string) => {
    if (!empId.trim()) {
      setTeacherError("Please enter an employee ID");
      return;
    }
    setTeacherSearching(true);
    setTeacherError(null);
    setTeacherResult(null);
    setTeacherSearched(true);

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
          setTeacherError("No teacher found with this employee ID");
          return;
        }

        // Fetch courses taught by this teacher
        const { data: coursesData } = await supabase
          .from("courses")
          .select("id, title, is_active")
          .eq("teacher_id", profileData.id);

        setTeacherResult({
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

        // Send notification for successful verification
        sendVerificationNotification(
          "teacher" as any,
          profileData.employee_id || "",
          profileData.full_name,
          coursesData?.map(c => c.title).join(", ")
        );
      } else {
        setTeacherError("No teacher found with this employee ID");
      }
    } catch (err: any) {
      console.error("Verification error:", err);
      setTeacherError("An error occurred during verification");
    } finally {
      setTeacherSearching(false);
    }
  };

  const getGrade = (percentage: number | null): string => {
    if (!percentage) return "N/A";
    if (percentage >= 90) return "A+";
    if (percentage >= 80) return "A";
    if (percentage >= 70) return "B+";
    if (percentage >= 60) return "B";
    if (percentage >= 50) return "C";
    if (percentage >= 40) return "D";
    return "F";
  };

  const handleTabChange = (value: string) => {
    setActiveTab(value);
    setSearchParams({ tab: value });
  };

  // JSON-LD for unified Verification portal
  const verifyPageJsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      "name": "Document Verification Portal - NCTC",
      "description": "Unified verification portal for certificates, marksheets, student IDs, and faculty credentials",
      "url": "https://nctc.lovable.app/verify",
      "mainEntity": {
        "@type": "Service",
        "name": "Document Verification Services",
        "description": "Online verification of certificates, marksheets, student IDs, and faculty credentials issued by NCTC",
        "provider": {
          "@type": "EducationalOrganization",
          "name": "NCTC - National Computer Training Centre",
          "url": "https://nctc.lovable.app"
        },
        "serviceType": "Document Verification",
        "areaServed": "IN",
        "hasOfferCatalog": {
          "@type": "OfferCatalog",
          "name": "Verification Services",
          "itemListElement": [
            {
              "@type": "Offer",
              "itemOffered": {
                "@type": "Service",
                "name": "Certificate Verification"
              }
            },
            {
              "@type": "Offer",
              "itemOffered": {
                "@type": "Service",
                "name": "Marksheet Verification"
              }
            },
            {
              "@type": "Offer",
              "itemOffered": {
                "@type": "Service",
                "name": "Student ID Verification"
              }
            },
            {
              "@type": "Offer",
              "itemOffered": {
                "@type": "Service",
                "name": "Teacher ID Verification"
              }
            }
          ]
        }
      }
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      "itemListElement": [
        {
          "@type": "ListItem",
          "position": 1,
          "name": "Home",
          "item": "https://nctc.lovable.app"
        },
        {
          "@type": "ListItem",
          "position": 2,
          "name": "Verify Documents",
          "item": "https://nctc.lovable.app/verify"
        }
      ]
    }
  ];

  return (
    <>
      <SEOHead
        title="Document Verification Portal - NCTC | Verify Certificates, Marksheets & IDs"
        description="Verify NCTC documents instantly. Authenticate certificates, marksheets, student IDs, and faculty credentials. Free online verification with QR scanner support."
        keywords="NCTC verification, verify certificate, verify marksheet, verify student ID, verify teacher ID, document authentication, credential verification"
        canonicalPath="/verify"
        jsonLd={verifyPageJsonLd}
      />
      <div className="min-h-screen bg-gradient-to-br from-background via-muted/30 to-background">
      {/* Header */}
      <header className="border-b bg-background/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <img src={nctcLogo} alt="NCTC" className="w-10 h-10 rounded-xl" />
            <span className="font-bold text-xl">NCTC</span>
          </Link>
          <Link to="/">
            <Button variant="ghost" className="gap-2">
              <ArrowLeft className="w-4 h-4" />
              Back to Home
            </Button>
          </Link>
        </div>
      </header>

      <main className="container mx-auto px-4 py-12">
        <div className="max-w-3xl mx-auto">
          {/* Title Section */}
          <div className="text-center mb-10">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-primary to-primary/70 mb-6">
              <Shield className="w-10 h-10 text-primary-foreground" />
            </div>
            <h1 className="text-3xl md:text-4xl font-bold mb-4">
              Document Verification
            </h1>
            <p className="text-muted-foreground text-lg">
              Verify the authenticity of NCTC certificates, marksheets, student IDs, and faculty credentials
            </p>
          </div>

          {/* Tabs */}
          <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
            <TabsList className="grid w-full grid-cols-4 mb-8">
              <TabsTrigger value="certificate" className="gap-2">
                <Award className="w-4 h-4" />
                <span className="hidden sm:inline">Certificate</span>
              </TabsTrigger>
              <TabsTrigger value="marksheet" className="gap-2">
                <FileText className="w-4 h-4" />
                <span className="hidden sm:inline">Marksheet</span>
              </TabsTrigger>
              <TabsTrigger value="student" className="gap-2">
                <IdCard className="w-4 h-4" />
                <span className="hidden sm:inline">Student</span>
              </TabsTrigger>
              <TabsTrigger value="teacher" className="gap-2">
                <UserCheck className="w-4 h-4" />
                <span className="hidden sm:inline">Teacher</span>
              </TabsTrigger>
            </TabsList>

            {/* Certificate Tab */}
            <TabsContent value="certificate">
              <Card className="mb-8 shadow-lg border-0">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Award className="w-5 h-5 text-amber-500" />
                    Certificate Verification
                  </CardTitle>
                  <CardDescription>
                    Enter the certificate number found at the bottom of the document
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex gap-3">
                    <div className="relative flex-1">
                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                      <Input
                        placeholder="e.g., NCTC-CERT-2024-00001"
                        value={certificateNumber}
                        onChange={(e) => setCertificateNumber(e.target.value.toUpperCase())}
                        onKeyDown={(e) => e.key === "Enter" && searchCertificate(certificateNumber)}
                        className="pl-12 h-12"
                      />
                    </div>
                    <Button 
                      onClick={() => searchCertificate(certificateNumber)} 
                      disabled={certificateSearching || !certificateNumber.trim()}
                      className="h-12 px-6"
                    >
                      {certificateSearching ? (
                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
                      ) : (
                        "Verify"
                      )}
                    </Button>
                  </div>
                  <div className="flex justify-center">
                    <QRScanner 
                      onScanSuccess={(value) => {
                        setCertificateNumber(value.toUpperCase());
                        searchCertificate(value);
                      }}
                    />
                  </div>
                </CardContent>
              </Card>

              {certificateSearched && (
                <>
                  {certificateResult && (
                    <Card className={`shadow-lg border-0 overflow-hidden ${
                      certificateResult.status === "issued" ? "ring-2 ring-green-500/20" : "ring-2 ring-red-500/20"
                    }`}>
                      <div className={`px-6 py-4 ${
                        certificateResult.status === "issued"
                          ? "bg-gradient-to-r from-green-500 to-emerald-600"
                          : "bg-gradient-to-r from-red-500 to-rose-600"
                      }`}>
                        <div className="flex items-center justify-center gap-3 text-white">
                          {certificateResult.status === "issued" ? (
                            <>
                              <CheckCircle className="w-6 h-6" />
                              <span className="text-xl font-semibold">Certificate Verified</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-6 h-6" />
                              <span className="text-xl font-semibold">Certificate Revoked</span>
                            </>
                          )}
                        </div>
                      </div>
                      <CardContent className="pt-8 pb-6">
                        <div className="text-center mb-8">
                          <Award className="w-16 h-16 mx-auto text-amber-500 mb-4" />
                          <h2 className="text-2xl font-bold mb-2">{certificateResult.profiles?.full_name}</h2>
                          {certificateResult.profiles?.roll_number && (
                            <p className="text-muted-foreground">Roll Number: {certificateResult.profiles.roll_number}</p>
                          )}
                        </div>

                        <div className="grid md:grid-cols-2 gap-6 mb-6">
                          <div className="flex items-start gap-4 p-4 rounded-xl bg-muted/50">
                            <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/30">
                              <BookOpen className="w-5 h-5 text-amber-600" />
                            </div>
                            <div>
                              <p className="text-sm text-muted-foreground">Course</p>
                              <p className="font-semibold">{certificateResult.courses?.title}</p>
                              <p className="text-sm text-muted-foreground">{certificateResult.courses?.duration_months} months</p>
                            </div>
                          </div>

                          <div className="flex items-start gap-4 p-4 rounded-xl bg-muted/50">
                            <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30">
                              <Calendar className="w-5 h-5 text-blue-600" />
                            </div>
                            <div>
                              <p className="text-sm text-muted-foreground">Issue Date</p>
                              <p className="font-semibold">{format(new Date(certificateResult.issue_date), "MMMM d, yyyy")}</p>
                            </div>
                          </div>

                          {certificateResult.grade && (
                            <div className="flex items-start gap-4 p-4 rounded-xl bg-muted/50">
                              <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900/30">
                                <Award className="w-5 h-5 text-green-600" />
                              </div>
                              <div>
                                <p className="text-sm text-muted-foreground">Grade</p>
                                <p className="font-semibold">{certificateResult.grade}</p>
                              </div>
                            </div>
                          )}

                          {certificateResult.final_score && (
                            <div className="flex items-start gap-4 p-4 rounded-xl bg-muted/50">
                              <div className="p-2 rounded-lg bg-purple-100 dark:bg-purple-900/30">
                                <User className="w-5 h-5 text-purple-600" />
                              </div>
                              <div>
                                <p className="text-sm text-muted-foreground">Final Score</p>
                                <p className="font-semibold">{certificateResult.final_score.toFixed(1)}%</p>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="text-center p-4 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800">
                          <p className="text-sm text-amber-700 dark:text-amber-400 mb-1">Certificate Number</p>
                          <p className="font-mono text-lg font-bold text-amber-900 dark:text-amber-300">{certificateResult.certificate_number}</p>
                        </div>

                        {certificateResult.status === "revoked" && (
                          <div className="mt-6 p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                            <div className="flex items-start gap-3">
                              <XCircle className="w-5 h-5 text-red-500 mt-0.5" />
                              <div>
                                <p className="font-semibold text-red-800 dark:text-red-400">This certificate has been revoked</p>
                                {certificateResult.revoked_at && (
                                  <p className="text-sm text-red-600 dark:text-red-400">
                                    Revoked on: {format(new Date(certificateResult.revoked_at), "MMMM d, yyyy")}
                                  </p>
                                )}
                                {certificateResult.revoked_reason && (
                                  <p className="text-sm text-red-600 dark:text-red-400 mt-1">
                                    Reason: {certificateResult.revoked_reason}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )}

                  {certificateNotFound && (
                    <Card className="shadow-lg border-0">
                      <CardContent className="py-12 text-center">
                        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-muted mb-6">
                          <XCircle className="w-8 h-8 text-muted-foreground" />
                        </div>
                        <h3 className="text-xl font-semibold mb-2">Certificate Not Found</h3>
                        <p className="text-muted-foreground max-w-md mx-auto">
                          We couldn't find a certificate with that number. Please check the certificate number and try again.
                        </p>
                      </CardContent>
                    </Card>
                  )}
                </>
              )}
            </TabsContent>

            {/* Marksheet Tab */}
            <TabsContent value="marksheet">
              <Card className="mb-8 shadow-lg border-0">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-blue-500" />
                    Marksheet Verification
                  </CardTitle>
                  <CardDescription>
                    Enter the marksheet number found at the top right corner of the document
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex gap-3">
                    <div className="relative flex-1">
                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                      <Input
                        placeholder="e.g., NCTC-MS-2024-00001"
                        value={marksheetNumber}
                        onChange={(e) => setMarksheetNumber(e.target.value.toUpperCase())}
                        onKeyDown={(e) => e.key === "Enter" && searchMarksheet(marksheetNumber)}
                        className="pl-12 h-12"
                      />
                    </div>
                    <Button 
                      onClick={() => searchMarksheet(marksheetNumber)} 
                      disabled={marksheetSearching || !marksheetNumber.trim()}
                      className="h-12 px-6"
                    >
                      {marksheetSearching ? (
                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
                      ) : (
                        "Verify"
                      )}
                    </Button>
                  </div>
                  <div className="flex justify-center">
                    <QRScanner 
                      onScanSuccess={(value) => {
                        setMarksheetNumber(value.toUpperCase());
                        searchMarksheet(value);
                      }}
                    />
                  </div>
                </CardContent>
              </Card>

              {marksheetSearched && (
                <>
                  {marksheetResult && (
                    <Card className={`shadow-lg border-0 overflow-hidden ${
                      marksheetResult.passed ? "ring-2 ring-green-500/20" : "ring-2 ring-red-500/20"
                    }`}>
                      <div className={`px-6 py-4 ${
                        marksheetResult.passed
                          ? "bg-gradient-to-r from-green-500 to-emerald-600"
                          : "bg-gradient-to-r from-red-500 to-rose-600"
                      }`}>
                        <div className="flex items-center justify-center gap-3 text-white">
                          {marksheetResult.passed ? (
                            <>
                              <CheckCircle className="w-6 h-6" />
                              <span className="text-xl font-semibold">Marksheet Verified - PASSED</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-6 h-6" />
                              <span className="text-xl font-semibold">Marksheet Verified - FAILED</span>
                            </>
                          )}
                        </div>
                      </div>

                      <CardContent className="pt-8 pb-6">
                        <div className="text-center mb-8">
                          <FileText className="w-16 h-16 mx-auto text-blue-500 mb-4" />
                          <h2 className="text-2xl font-bold mb-2">{marksheetResult.student?.full_name}</h2>
                          <div className="flex flex-col gap-1">
                            {marksheetResult.student?.roll_number && (
                              <p className="text-muted-foreground">Roll Number: {marksheetResult.student.roll_number}</p>
                            )}
                            {marksheetResult.student?.registration_number && (
                              <p className="text-muted-foreground">Registration Number: {marksheetResult.student.registration_number}</p>
                            )}
                          </div>
                        </div>

                        <div className="grid md:grid-cols-2 gap-6 mb-6">
                          <div className="flex items-start gap-4 p-4 rounded-xl bg-muted/50">
                            <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30">
                              <BookOpen className="w-5 h-5 text-blue-600" />
                            </div>
                            <div>
                              <p className="text-sm text-muted-foreground">Course</p>
                              <p className="font-semibold">{marksheetResult.exam?.course?.title}</p>
                            </div>
                          </div>

                          <div className="flex items-start gap-4 p-4 rounded-xl bg-muted/50">
                            <div className="p-2 rounded-lg bg-purple-100 dark:bg-purple-900/30">
                              <FileText className="w-5 h-5 text-purple-600" />
                            </div>
                            <div>
                              <p className="text-sm text-muted-foreground">Exam</p>
                              <p className="font-semibold">{marksheetResult.exam?.title}</p>
                            </div>
                          </div>

                          <div className="flex items-start gap-4 p-4 rounded-xl bg-muted/50">
                            <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900/30">
                              <Award className="w-5 h-5 text-green-600" />
                            </div>
                            <div>
                              <p className="text-sm text-muted-foreground">Score & Grade</p>
                              <p className="font-semibold">
                                {marksheetResult.score}/{marksheetResult.total_marks} ({marksheetResult.percentage?.toFixed(1)}%)
                              </p>
                              <p className="text-sm text-muted-foreground">Grade: {getGrade(marksheetResult.percentage)}</p>
                            </div>
                          </div>

                          <div className="flex items-start gap-4 p-4 rounded-xl bg-muted/50">
                            <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/30">
                              <Calendar className="w-5 h-5 text-amber-600" />
                            </div>
                            <div>
                              <p className="text-sm text-muted-foreground">Exam Date</p>
                              <p className="font-semibold">
                                {marksheetResult.submitted_at ? format(new Date(marksheetResult.submitted_at), "MMMM d, yyyy") : "N/A"}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="text-center p-4 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
                          <p className="text-sm text-blue-700 dark:text-blue-400 mb-1">Marksheet Number</p>
                          <p className="font-mono text-lg font-bold text-blue-900 dark:text-blue-300">{marksheetResult.marksheet_number}</p>
                        </div>

                        {marksheetResult.feedback && (
                          <div className="mt-6 p-4 rounded-xl bg-muted/50 border">
                            <p className="text-sm text-muted-foreground mb-2">Examiner's Remarks</p>
                            <p className="italic">{marksheetResult.feedback}</p>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )}

                  {marksheetNotFound && (
                    <Card className="shadow-lg border-0">
                      <CardContent className="py-12 text-center">
                        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-muted mb-6">
                          <XCircle className="w-8 h-8 text-muted-foreground" />
                        </div>
                        <h3 className="text-xl font-semibold mb-2">Marksheet Not Found</h3>
                        <p className="text-muted-foreground max-w-md mx-auto">
                          We couldn't find a marksheet with that number. Please check the marksheet number and try again.
                        </p>
                      </CardContent>
                    </Card>
                  )}
                </>
              )}
            </TabsContent>

            {/* Student ID Tab */}
            <TabsContent value="student">
              <Card className="mb-8 shadow-lg border-0">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <IdCard className="w-5 h-5 text-green-500" />
                    Student ID Verification
                  </CardTitle>
                  <CardDescription>
                    Enter the roll number from the student's ID card
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex gap-3">
                    <div className="relative flex-1">
                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                      <Input
                        placeholder="e.g., NCTC-2026-001"
                        value={rollNumber}
                        onChange={(e) => setRollNumber(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && searchStudent(rollNumber)}
                        className="pl-12 h-12"
                      />
                    </div>
                    <Button 
                      onClick={() => searchStudent(rollNumber)} 
                      disabled={studentSearching || !rollNumber.trim()}
                      className="h-12 px-6"
                    >
                      {studentSearching ? (
                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
                      ) : (
                        "Verify"
                      )}
                    </Button>
                  </div>
                  <div className="flex justify-center">
                    <QRScanner 
                      onScanSuccess={(value) => {
                        setRollNumber(value);
                        searchStudent(value);
                      }}
                    />
                  </div>
                </CardContent>
              </Card>

              {studentSearched && (
                <>
                  {studentResult ? (
                    <Card className="border-green-500/50 bg-green-500/5 shadow-lg">
                      <CardContent className="pt-6">
                        <div className="flex items-center gap-3 mb-6">
                          <div className="w-12 h-12 rounded-full bg-green-500/20 flex items-center justify-center">
                            <CheckCircle className="w-6 h-6 text-green-600" />
                          </div>
                          <div>
                            <h3 className="font-semibold text-green-700 dark:text-green-400">Student Verified</h3>
                            <p className="text-sm text-muted-foreground">This student is registered with NCTC</p>
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-6">
                          <Avatar className="w-24 h-24 border-2 border-primary/20">
                            <AvatarImage src={studentResult.avatar_url || undefined} alt={studentResult.full_name} />
                            <AvatarFallback className="text-2xl bg-primary/10">
                              {studentResult.full_name.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>

                          <div className="flex-1 space-y-3">
                            <div>
                              <p className="text-sm text-muted-foreground">Full Name</p>
                              <p className="font-semibold text-lg">{studentResult.full_name}</p>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <p className="text-sm text-muted-foreground flex items-center gap-1">
                                  <Hash className="w-3 h-3" /> Roll Number
                                </p>
                                <p className="font-mono font-medium">{studentResult.roll_number}</p>
                              </div>
                              {studentResult.registration_number && (
                                <div>
                                  <p className="text-sm text-muted-foreground flex items-center gap-1">
                                    <FileText className="w-3 h-3" /> Registration No
                                  </p>
                                  <p className="font-mono font-medium">{studentResult.registration_number}</p>
                                </div>
                              )}
                            </div>

                            {studentResult.enrollments && studentResult.enrollments.length > 0 && (
                              <div>
                                <p className="text-sm text-muted-foreground flex items-center gap-1 mb-2">
                                  <BookOpen className="w-3 h-3" /> Enrolled Courses
                                </p>
                                <div className="flex flex-wrap gap-2">
                                  {studentResult.enrollments.map((enrollment, index) => (
                                    <Badge 
                                      key={index} 
                                      variant={enrollment.status === "active" ? "default" : "secondary"}
                                      className="text-xs"
                                    >
                                      {enrollment.courses?.title}
                                    </Badge>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ) : studentError ? (
                    <Card className="border-destructive/50 bg-destructive/5 shadow-lg">
                      <CardContent className="pt-6">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-full bg-destructive/20 flex items-center justify-center">
                            <XCircle className="w-6 h-6 text-destructive" />
                          </div>
                          <div>
                            <h3 className="font-semibold text-destructive">Verification Failed</h3>
                            <p className="text-sm text-muted-foreground">{studentError}</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ) : null}
                </>
              )}
            </TabsContent>

            {/* Teacher Tab */}
            <TabsContent value="teacher">
              <Card className="mb-8 shadow-lg border-0">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <UserCheck className="w-5 h-5 text-teacher-primary" />
                    Teacher Verification
                  </CardTitle>
                  <CardDescription>
                    Enter the employee ID from the teacher's ID card or authorization certificate
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex gap-3">
                    <div className="relative flex-1">
                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                      <Input
                        placeholder="e.g., NCTC-EMP-2026-1001"
                        value={employeeId}
                        onChange={(e) => setEmployeeId(e.target.value.toUpperCase())}
                        onKeyDown={(e) => e.key === "Enter" && searchTeacher(employeeId)}
                        className="pl-12 h-12"
                      />
                    </div>
                    <Button 
                      onClick={() => searchTeacher(employeeId)} 
                      disabled={teacherSearching || !employeeId.trim()}
                      className="h-12 px-6"
                    >
                      {teacherSearching ? (
                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
                      ) : (
                        "Verify"
                      )}
                    </Button>
                  </div>
                  <div className="flex justify-center">
                    <QRScanner 
                      onScanSuccess={(value) => {
                        setEmployeeId(value.toUpperCase());
                        searchTeacher(value);
                      }}
                    />
                  </div>
                </CardContent>
              </Card>

              {teacherSearched && (
                <>
                  {teacherResult ? (
                    <Card className="shadow-lg border-0 overflow-hidden ring-2 ring-green-500/20">
                      <div className="px-6 py-4 bg-gradient-to-r from-green-500 to-emerald-600">
                        <div className="flex items-center justify-center gap-3 text-white">
                          <CheckCircle className="w-6 h-6" />
                          <span className="text-xl font-semibold">Teacher Verified</span>
                        </div>
                      </div>

                      <CardContent className="pt-8 pb-6">
                        <div className="flex flex-col items-center mb-8">
                          <Avatar className="w-24 h-24 border-4 border-background shadow-xl mb-4">
                            <AvatarImage src={teacherResult.avatar_url || undefined} alt={teacherResult.full_name} />
                            <AvatarFallback className="text-3xl bg-gradient-to-br from-teacher-primary to-teacher-secondary text-white">
                              {teacherResult.full_name.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <h2 className="text-2xl font-bold mb-2">{teacherResult.full_name}</h2>
                          <Badge variant="secondary" className="bg-teacher-primary/10 text-teacher-primary border-0">
                            <UserCheck className="w-3 h-3 mr-1" />
                            Verified Faculty
                          </Badge>
                        </div>

                        <div className="grid md:grid-cols-2 gap-6 mb-6">
                          <div className="flex items-start gap-4 p-4 rounded-xl bg-muted/50">
                            <div className="p-2 rounded-lg bg-teacher-primary/10">
                              <Briefcase className="w-5 h-5 text-teacher-primary" />
                            </div>
                            <div>
                              <p className="text-sm text-muted-foreground">Employee ID</p>
                              <p className="font-mono font-semibold">{teacherResult.employee_id}</p>
                            </div>
                          </div>

                          {teacherResult.email && (
                            <div className="flex items-start gap-4 p-4 rounded-xl bg-muted/50">
                              <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30">
                                <Mail className="w-5 h-5 text-blue-600" />
                              </div>
                              <div>
                                <p className="text-sm text-muted-foreground">Email</p>
                                <p className="font-semibold truncate">{teacherResult.email}</p>
                              </div>
                            </div>
                          )}

                          {teacherResult.phone && (
                            <div className="flex items-start gap-4 p-4 rounded-xl bg-muted/50">
                              <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900/30">
                                <Phone className="w-5 h-5 text-green-600" />
                              </div>
                              <div>
                                <p className="text-sm text-muted-foreground">Phone</p>
                                <p className="font-semibold">{teacherResult.phone}</p>
                              </div>
                            </div>
                          )}

                          <div className="flex items-start gap-4 p-4 rounded-xl bg-muted/50">
                            <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/30">
                              <Calendar className="w-5 h-5 text-amber-600" />
                            </div>
                            <div>
                              <p className="text-sm text-muted-foreground">Joined NCTC</p>
                              <p className="font-semibold">{format(new Date(teacherResult.created_at), "MMMM d, yyyy")}</p>
                            </div>
                          </div>
                        </div>

                        {teacherResult.courses.length > 0 && (
                          <div className="p-4 rounded-xl bg-muted/50 mb-4">
                            <p className="text-sm text-muted-foreground mb-3 flex items-center gap-1">
                              <BookOpen className="w-4 h-4" /> Courses Teaching
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {teacherResult.courses.map((course) => (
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

                        {teacherResult.bio && (
                          <div className="p-4 rounded-xl bg-muted/50">
                            <p className="text-sm text-muted-foreground mb-2 flex items-center gap-1">
                              <User className="w-4 h-4" /> About
                            </p>
                            <p className="text-sm">{teacherResult.bio}</p>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ) : teacherError ? (
                    <Card className="border-destructive/50 bg-destructive/5 shadow-lg">
                      <CardContent className="pt-6">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-full bg-destructive/20 flex items-center justify-center">
                            <XCircle className="w-6 h-6 text-destructive" />
                          </div>
                          <div>
                            <h3 className="font-semibold text-destructive">Verification Failed</h3>
                            <p className="text-sm text-muted-foreground">{teacherError}</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ) : null}
                </>
              )}
            </TabsContent>
          </Tabs>

          {/* Help Text */}
          <div className="mt-8 text-center text-muted-foreground text-sm">
            <p>
              If you need assistance, please contact{" "}
              <a href="mailto:sahidaktar468@gmail.com" className="text-primary hover:underline">
                sahidaktar468@gmail.com
              </a>
            </p>
          </div>
        </div>
      </main>
    </div>
    </>
  );
};

export default Verify;

