import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "react-router-dom";
import { Search, CheckCircle, XCircle, Calendar, BookOpen, User, GraduationCap, ArrowLeft, Shield, FileText, Award } from "lucide-react";
import { format } from "date-fns";
import QRScanner from "@/components/verification/QRScanner";
import SEOHead from "@/components/SEOHead";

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
  exam: {
    title: string;
    course: {
      title: string;
    };
  };
  student: {
    full_name: string;
    roll_number: string | null;
    registration_number: string | null;
  };
}

const VerifyMarksheet = () => {
  const [searchParams] = useSearchParams();
  const [marksheetNumber, setMarksheetNumber] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<MarksheetResult | null>(null);
  const [notFound, setNotFound] = useState(false);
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

  useEffect(() => {
    const marksheetFromUrl = searchParams.get("marksheet");
    if (marksheetFromUrl) {
      setMarksheetNumber(marksheetFromUrl);
      searchMarksheet(marksheetFromUrl);
    }
  }, [searchParams]);

  const searchMarksheet = async (marksheetNum: string) => {
    if (!marksheetNum.trim()) return;

    setIsSearching(true);
    setNotFound(false);
    setSearchResult(null);
    setHasSearched(true);

    try {
      // Fetch submission with marksheet number
      const { data: submissionData, error } = await supabase
        .from("exam_submissions")
        .select("*")
        .eq("marksheet_number", marksheetNum.trim().toUpperCase())
        .eq("status", "graded")
        .maybeSingle();

      if (error) throw error;

      if (submissionData) {
        // Fetch related exam, course and student data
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

        setSearchResult({
          ...submissionData,
          exam: {
            title: examRes.data?.title || "",
            course: { title: courseName }
          },
          student: studentRes.data || { full_name: "", roll_number: null, registration_number: null }
        } as MarksheetResult);
      } else {
        setNotFound(true);
      }
    } catch (error) {
      console.error("Error searching marksheet:", error);
      setNotFound(true);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSearch = () => searchMarksheet(marksheetNumber);

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSearch();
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

  // JSON-LD for Marksheet Verification page
  const verifyMarksheetJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "name": "Marksheet Verification - NCTC",
    "description": "Verify exam marksheet authenticity issued by National Computer Training Centre",
    "url": "https://nctc.lovable.app/verify-marksheet",
    "mainEntity": {
      "@type": "Service",
      "name": "Marksheet Verification Service",
      "description": "Online verification of exam results and academic marksheets",
      "provider": {
        "@type": "EducationalOrganization",
        "name": "NCTC - National Computer Training Centre",
        "url": "https://nctc.lovable.app"
      },
      "serviceType": "Academic Verification",
      "areaServed": "IN"
    }
  };

  return (
    <>
      <SEOHead
        title="Verify Marksheet - NCTC | Exam Results Verification Portal"
        description="Verify NCTC exam marksheet authenticity instantly. Enter marksheet number or scan QR code to validate exam results. Free online academic verification service."
        keywords="verify marksheet, NCTC marksheet verification, exam result verification, marksheet authentication, academic result check, NCTC exam results"
        canonicalPath="/verify-marksheet"
        jsonLd={verifyMarksheetJsonLd}
      />
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
        <header className="border-b bg-white/80 backdrop-blur-sm sticky top-0 z-50">
          <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
              <GraduationCap className="w-6 h-6 text-white" />
            </div>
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
        <div className="max-w-2xl mx-auto">
          <div className="text-center mb-10">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 mb-6">
              <FileText className="w-10 h-10 text-white" />
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              Marksheet Verification
            </h1>
            <p className="text-gray-600 text-lg">
              Enter a marksheet number to verify its authenticity
            </p>
          </div>

          <Card className="mb-8 shadow-lg border-0">
            <CardContent className="pt-6 space-y-4">
              <div className="flex gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <Input
                    placeholder="Enter marksheet number (e.g., NCTC-MS-2024-00001)"
                    value={marksheetNumber}
                    onChange={(e) => setMarksheetNumber(e.target.value.toUpperCase())}
                    onKeyDown={handleKeyPress}
                    className="pl-12 h-14 text-lg"
                  />
                </div>
                <Button 
                  onClick={handleSearch} 
                  disabled={isSearching || !marksheetNumber.trim()}
                  className="h-14 px-8 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700"
                >
                  {isSearching ? (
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
                  buttonClassName="h-10"
                />
              </div>
            </CardContent>
          </Card>

          {hasSearched && (
            <>
              {searchResult && (
                <Card className={`shadow-lg border-0 overflow-hidden ${
                  searchResult.passed 
                    ? "ring-2 ring-green-500/20" 
                    : "ring-2 ring-red-500/20"
                }`}>
                  <div className={`px-6 py-4 ${
                    searchResult.passed
                      ? "bg-gradient-to-r from-green-500 to-emerald-600"
                      : "bg-gradient-to-r from-red-500 to-rose-600"
                  }`}>
                    <div className="flex items-center justify-center gap-3 text-white">
                      {searchResult.passed ? (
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
                      <h2 className="text-2xl font-bold text-gray-900 mb-2">
                        {searchResult.student?.full_name}
                      </h2>
                      <div className="flex flex-col gap-1">
                        {searchResult.student?.roll_number && (
                          <p className="text-gray-500">Roll Number: {searchResult.student.roll_number}</p>
                        )}
                        {searchResult.student?.registration_number && (
                          <p className="text-gray-500">Registration Number: {searchResult.student.registration_number}</p>
                        )}
                      </div>
                    </div>

                    <div className="grid md:grid-cols-2 gap-6 mb-6">
                      <div className="flex items-start gap-4 p-4 rounded-xl bg-gray-50">
                        <div className="p-2 rounded-lg bg-blue-100">
                          <BookOpen className="w-5 h-5 text-blue-600" />
                        </div>
                        <div>
                          <p className="text-sm text-gray-500">Course</p>
                          <p className="font-semibold text-gray-900">{searchResult.exam?.course?.title}</p>
                        </div>
                      </div>

                      <div className="flex items-start gap-4 p-4 rounded-xl bg-gray-50">
                        <div className="p-2 rounded-lg bg-purple-100">
                          <FileText className="w-5 h-5 text-purple-600" />
                        </div>
                        <div>
                          <p className="text-sm text-gray-500">Exam</p>
                          <p className="font-semibold text-gray-900">{searchResult.exam?.title}</p>
                        </div>
                      </div>

                      <div className="flex items-start gap-4 p-4 rounded-xl bg-gray-50">
                        <div className="p-2 rounded-lg bg-green-100">
                          <Award className="w-5 h-5 text-green-600" />
                        </div>
                        <div>
                          <p className="text-sm text-gray-500">Score & Grade</p>
                          <p className="font-semibold text-gray-900">
                            {searchResult.score}/{searchResult.total_marks} ({searchResult.percentage?.toFixed(1)}%)
                          </p>
                          <p className="text-sm text-gray-600">Grade: {getGrade(searchResult.percentage)}</p>
                        </div>
                      </div>

                      <div className="flex items-start gap-4 p-4 rounded-xl bg-gray-50">
                        <div className="p-2 rounded-lg bg-amber-100">
                          <Calendar className="w-5 h-5 text-amber-600" />
                        </div>
                        <div>
                          <p className="text-sm text-gray-500">Exam Date</p>
                          <p className="font-semibold text-gray-900">
                            {searchResult.submitted_at ? format(new Date(searchResult.submitted_at), "MMMM d, yyyy") : "N/A"}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="text-center p-4 rounded-xl bg-blue-50 border border-blue-200">
                      <p className="text-sm text-blue-700 mb-1">Marksheet Number</p>
                      <p className="font-mono text-lg font-bold text-blue-900">{searchResult.marksheet_number}</p>
                    </div>

                    {searchResult.feedback && (
                      <div className="mt-6 p-4 rounded-xl bg-gray-50 border border-gray-200">
                        <p className="text-sm text-gray-500 mb-2">Examiner's Remarks</p>
                        <p className="text-gray-700 italic">{searchResult.feedback}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {notFound && (
                <Card className="shadow-lg border-0">
                  <CardContent className="py-12 text-center">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gray-100 mb-6">
                      <XCircle className="w-8 h-8 text-gray-400" />
                    </div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">Marksheet Not Found</h3>
                    <p className="text-gray-500 max-w-md mx-auto">
                      We couldn't find a marksheet with that number. Please check the marksheet number and try again.
                    </p>
                  </CardContent>
                </Card>
              )}
            </>
          )}

          <div className="mt-8 text-center text-gray-500 text-sm">
            <p>The marksheet number can be found at the top right corner of the marksheet document.</p>
            <p className="mt-2">
              If you need assistance, please contact{" "}
              <a href={`mailto:${instituteEmail}`} className="text-primary hover:underline">{instituteEmail}</a>
            </p>
          </div>
        </div>
      </main>
    </div>
    </>
  );
};

export default VerifyMarksheet;