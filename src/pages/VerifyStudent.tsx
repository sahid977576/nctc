import { useState, useEffect } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Search, CheckCircle, XCircle, User, Hash, FileText, BookOpen, ArrowLeft, Shield } from "lucide-react";
import QRScanner from "@/components/verification/QRScanner";
import SEOHead from "@/components/SEOHead";

interface StudentData {
  full_name: string;
  roll_number: string;
  registration_number: string | null;
  avatar_url: string | null;
  email: string | null;
  created_at: string;
  enrollments: {
    status: string;
    courses: {
      title: string;
    };
  }[];
}

const VerifyStudent = () => {
  const [searchParams] = useSearchParams();
  const initialRoll = searchParams.get("roll") || "";
  
  const [rollNumber, setRollNumber] = useState(initialRoll);
  const [studentData, setStudentData] = useState<StudentData | null>(null);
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

  const searchStudent = async (rollNum: string) => {
    if (!rollNum.trim()) {
      setError("Please enter a roll number");
      return;
    }

    setIsLoading(true);
    setError(null);
    setHasSearched(true);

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

        setStudentData({
          full_name: profileData.full_name,
          roll_number: profileData.roll_number,
          registration_number: profileData.registration_number,
          avatar_url: profileData.avatar_url,
          email: profileData.email,
          created_at: profileData.created_at,
          enrollments: enrollmentsWithCourses
        });
      } else {
        setStudentData(null);
        setError("No student found with this roll number");
      }
    } catch (err: any) {
      console.error("Verification error:", err);
      setError("An error occurred during verification");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerify = () => searchStudent(rollNumber);

  // Auto-verify if roll number is in URL
  useState(() => {
    if (initialRoll) {
      searchStudent(initialRoll);
    }
  });

  // JSON-LD for Student Verification page
  const verifyStudentJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "name": "Student ID Verification - NCTC",
    "description": "Verify student enrollment status at National Computer Training Centre",
    "url": "https://nctc.lovable.app/verify-student",
    "mainEntity": {
      "@type": "Service",
      "name": "Student Verification Service",
      "description": "Online verification of student identity cards and enrollment status",
      "provider": {
        "@type": "EducationalOrganization",
        "name": "NCTC - National Computer Training Centre",
        "url": "https://nctc.lovable.app"
      },
      "serviceType": "Identity Verification",
      "areaServed": "IN"
    }
  };

  return (
    <>
      <SEOHead
        title="Verify Student ID - NCTC | Student Enrollment Verification Portal"
        description="Verify NCTC student enrollment status instantly. Enter roll number or scan QR code to authenticate student IDs issued by National Computer Training Centre. Free verification service."
        keywords="verify student ID, NCTC student verification, student ID check, enrollment verification, roll number verification, student identity verification, NCTC roll number"
        canonicalPath="/verify-student"
        jsonLd={verifyStudentJsonLd}
      />
      <div className="min-h-screen bg-gradient-to-br from-background via-muted/30 to-background">
        {/* Header */}
        <header className="border-b bg-background/80 backdrop-blur-sm sticky top-0 z-50">
          <div className="container mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
            <Link to="/" className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Home</span>
            </Link>
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-primary" />
              <span className="font-semibold">NCTC Student Verification</span>
            </div>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-12">
        <div className="max-w-xl mx-auto space-y-8">
          {/* Title */}
          <div className="text-center space-y-2">
            <h1 className="text-3xl font-bold">Verify Student</h1>
            <p className="text-muted-foreground">
              Enter a student's roll number to verify their enrollment status
            </p>
          </div>

          {/* Search Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Search className="w-5 h-5" />
                Student Lookup
              </CardTitle>
              <CardDescription>
                Enter the roll number from the student's ID card
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Input
                  placeholder="Enter roll number (e.g., NCTC-2026-001)"
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleVerify()}
                />
                <Button onClick={handleVerify} disabled={isLoading}>
                  {isLoading ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                  ) : (
                    <Search className="w-4 h-4" />
                  )}
                </Button>
              </div>
              <div className="flex justify-center">
                <QRScanner 
                  onScanSuccess={(value) => {
                    setRollNumber(value);
                    searchStudent(value);
                  }}
                  buttonClassName="h-9"
                />
              </div>
            </CardContent>
          </Card>

          {/* Results */}
          {hasSearched && !isLoading && (
            <>
              {studentData ? (
                <Card className="border-green-500/50 bg-green-500/5">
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
                      {/* Student Photo */}
                      <Avatar className="w-24 h-24 border-2 border-primary/20">
                        <AvatarImage src={studentData.avatar_url || undefined} alt={studentData.full_name} />
                        <AvatarFallback className="text-2xl bg-primary/10">
                          {studentData.full_name.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>

                      {/* Student Details */}
                      <div className="flex-1 space-y-3">
                        <div>
                          <p className="text-sm text-muted-foreground">Full Name</p>
                          <p className="font-semibold text-lg">{studentData.full_name}</p>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <p className="text-sm text-muted-foreground flex items-center gap-1">
                              <Hash className="w-3 h-3" /> Roll Number
                            </p>
                            <p className="font-mono font-medium">{studentData.roll_number}</p>
                          </div>
                          {studentData.registration_number && (
                            <div>
                              <p className="text-sm text-muted-foreground flex items-center gap-1">
                                <FileText className="w-3 h-3" /> Registration No
                              </p>
                              <p className="font-mono font-medium">{studentData.registration_number}</p>
                            </div>
                          )}
                        </div>

                        {/* Enrolled Courses */}
                        {studentData.enrollments && studentData.enrollments.length > 0 && (
                          <div>
                            <p className="text-sm text-muted-foreground flex items-center gap-1 mb-2">
                              <BookOpen className="w-3 h-3" /> Enrolled Courses
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {studentData.enrollments.map((enrollment, index) => (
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
              ) : error ? (
                <Card className="border-destructive/50 bg-destructive/5">
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-destructive/20 flex items-center justify-center">
                        <XCircle className="w-6 h-6 text-destructive" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-destructive">Verification Failed</h3>
                        <p className="text-sm text-muted-foreground">{error}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ) : null}
            </>
          )}

          {/* Info */}
          <Card className="bg-muted/50">
            <CardContent className="pt-6">
              <div className="flex items-start gap-3">
                <User className="w-5 h-5 text-primary mt-0.5" />
                <div className="text-sm text-muted-foreground">
                  <p className="font-medium text-foreground mb-1">About Student Verification</p>
                  <p>
                    This verification system allows you to confirm the enrollment status of NCTC students.
                    Simply enter the roll number printed on the student's ID card or scan the QR code.
                  </p>
                  <p className="mt-2">
                    Need help? Contact us at{" "}
                    <a href={`mailto:${instituteEmail}`} className="text-primary hover:underline">{instituteEmail}</a>
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
    </>
  );
};

export default VerifyStudent;
