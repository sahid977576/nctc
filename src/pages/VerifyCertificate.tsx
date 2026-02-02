import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "react-router-dom";
import { Award, Search, CheckCircle, XCircle, Calendar, BookOpen, User, GraduationCap, ArrowLeft, Shield } from "lucide-react";
import { format } from "date-fns";
import QRScanner from "@/components/verification/QRScanner";
import SEOHead from "@/components/SEOHead";

interface CertificateResult {
  id: string;
  certificate_number: string;
  issue_date: string;
  grade: string | null;
  final_score: number | null;
  status: string;
  revoked_at: string | null;
  revoked_reason: string | null;
  courses: {
    title: string;
    duration_months: number;
  };
  profiles: {
    full_name: string;
    roll_number: string | null;
  };
}

const VerifyCertificate = () => {
  const [searchParams] = useSearchParams();
  const [certificateNumber, setCertificateNumber] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<CertificateResult | null>(null);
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

  // Auto-search if cert param is present in URL
  useEffect(() => {
    const certFromUrl = searchParams.get("cert");
    if (certFromUrl) {
      setCertificateNumber(certFromUrl);
      // Trigger search after setting the value
      searchCertificate(certFromUrl);
    }
  }, [searchParams]);

  const searchCertificate = async (certNum: string) => {
    if (!certNum.trim()) return;

    setIsSearching(true);
    setNotFound(false);
    setSearchResult(null);
    setHasSearched(true);

    try {
      const { data, error } = await supabase
        .from("certificates")
        .select(`
          id,
          certificate_number,
          issue_date,
          grade,
          final_score,
          status,
          revoked_at,
          revoked_reason,
          courses (title, duration_months),
          profiles:student_id (full_name, roll_number)
        `)
        .eq("certificate_number", certNum.trim().toUpperCase())
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setSearchResult(data as unknown as CertificateResult);
      } else {
        setNotFound(true);
      }
    } catch (error) {
      console.error("Error searching certificate:", error);
      setNotFound(true);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSearch = () => {
    searchCertificate(certificateNumber);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  // JSON-LD for Certificate Verification page
  const verifyCertificateJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "name": "Certificate Verification - NCTC",
    "description": "Verify certificate authenticity issued by National Computer Training Centre",
    "url": "https://nctc.lovable.app/verify-certificate",
    "mainEntity": {
      "@type": "Service",
      "name": "Certificate Verification Service",
      "description": "Online verification of course completion certificates and credentials",
      "provider": {
        "@type": "EducationalOrganization",
        "name": "NCTC - National Computer Training Centre",
        "url": "https://nctc.lovable.app"
      },
      "serviceType": "Document Verification",
      "areaServed": "IN"
    }
  };

  return (
    <>
      <SEOHead
        title="Verify Certificate - NCTC | Certificate Authentication Portal"
        description="Verify NCTC certificate authenticity instantly. Enter certificate number or scan QR code to validate course completion certificates. Free online verification service."
        keywords="verify certificate, NCTC certificate verification, certificate authentication, genuine certificate check, course certificate validation, NCTC certificate number"
        canonicalPath="/verify-certificate"
        jsonLd={verifyCertificateJsonLd}
      />
      <div className="min-h-screen bg-gradient-to-br from-amber-50 via-white to-orange-50">
        {/* Header */}
        <header className="border-b bg-white/80 backdrop-blur-sm sticky top-0 z-50">
          <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center">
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
          {/* Title Section */}
          <div className="text-center mb-10">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-amber-500 to-orange-600 mb-6">
              <Shield className="w-10 h-10 text-white" />
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              Certificate Verification
            </h1>
            <p className="text-gray-600 text-lg">
              Enter a certificate number to verify its authenticity
            </p>
          </div>

          {/* Search Box */}
          <Card className="mb-8 shadow-lg border-0">
            <CardContent className="pt-6 space-y-4">
              <div className="flex gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <Input
                    placeholder="Enter certificate number (e.g., NCTC-CERT-2024-00001)"
                    value={certificateNumber}
                    onChange={(e) => setCertificateNumber(e.target.value.toUpperCase())}
                    onKeyDown={handleKeyPress}
                    className="pl-12 h-14 text-lg"
                  />
                </div>
                <Button 
                  onClick={handleSearch} 
                  disabled={isSearching || !certificateNumber.trim()}
                  className="h-14 px-8 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700"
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
                    setCertificateNumber(value.toUpperCase());
                    searchCertificate(value);
                  }}
                  buttonClassName="h-10"
                />
              </div>
            </CardContent>
          </Card>

          {/* Results */}
          {hasSearched && (
            <>
              {/* Certificate Found */}
              {searchResult && (
                <Card className={`shadow-lg border-0 overflow-hidden ${
                  searchResult.status === "issued" 
                    ? "ring-2 ring-green-500/20" 
                    : "ring-2 ring-red-500/20"
                }`}>
                  {/* Status Banner */}
                  <div className={`px-6 py-4 ${
                    searchResult.status === "issued"
                      ? "bg-gradient-to-r from-green-500 to-emerald-600"
                      : "bg-gradient-to-r from-red-500 to-rose-600"
                  }`}>
                    <div className="flex items-center justify-center gap-3 text-white">
                      {searchResult.status === "issued" ? (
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
                    {/* Certificate Preview */}
                    <div className="text-center mb-8">
                      <Award className="w-16 h-16 mx-auto text-amber-500 mb-4" />
                      <h2 className="text-2xl font-bold text-gray-900 mb-2">
                        {searchResult.profiles?.full_name}
                      </h2>
                      {searchResult.profiles?.roll_number && (
                        <p className="text-gray-500">Roll Number: {searchResult.profiles.roll_number}</p>
                      )}
                    </div>

                    {/* Details Grid */}
                    <div className="grid md:grid-cols-2 gap-6 mb-6">
                      <div className="flex items-start gap-4 p-4 rounded-xl bg-gray-50">
                        <div className="p-2 rounded-lg bg-amber-100">
                          <BookOpen className="w-5 h-5 text-amber-600" />
                        </div>
                        <div>
                          <p className="text-sm text-gray-500">Course</p>
                          <p className="font-semibold text-gray-900">{searchResult.courses?.title}</p>
                          <p className="text-sm text-gray-500">{searchResult.courses?.duration_months} months</p>
                        </div>
                      </div>

                      <div className="flex items-start gap-4 p-4 rounded-xl bg-gray-50">
                        <div className="p-2 rounded-lg bg-blue-100">
                          <Calendar className="w-5 h-5 text-blue-600" />
                        </div>
                        <div>
                          <p className="text-sm text-gray-500">Issue Date</p>
                          <p className="font-semibold text-gray-900">
                            {format(new Date(searchResult.issue_date), "MMMM d, yyyy")}
                          </p>
                        </div>
                      </div>

                      {searchResult.grade && (
                        <div className="flex items-start gap-4 p-4 rounded-xl bg-gray-50">
                          <div className="p-2 rounded-lg bg-green-100">
                            <Award className="w-5 h-5 text-green-600" />
                          </div>
                          <div>
                            <p className="text-sm text-gray-500">Grade</p>
                            <p className="font-semibold text-gray-900">{searchResult.grade}</p>
                          </div>
                        </div>
                      )}

                      {searchResult.final_score && (
                        <div className="flex items-start gap-4 p-4 rounded-xl bg-gray-50">
                          <div className="p-2 rounded-lg bg-purple-100">
                            <User className="w-5 h-5 text-purple-600" />
                          </div>
                          <div>
                            <p className="text-sm text-gray-500">Final Score</p>
                            <p className="font-semibold text-gray-900">{searchResult.final_score.toFixed(1)}%</p>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Certificate Number */}
                    <div className="text-center p-4 rounded-xl bg-amber-50 border border-amber-200">
                      <p className="text-sm text-amber-700 mb-1">Certificate Number</p>
                      <p className="font-mono text-lg font-bold text-amber-900">{searchResult.certificate_number}</p>
                    </div>

                    {/* Revocation Info */}
                    {searchResult.status === "revoked" && (
                      <div className="mt-6 p-4 rounded-xl bg-red-50 border border-red-200">
                        <div className="flex items-start gap-3">
                          <XCircle className="w-5 h-5 text-red-500 mt-0.5" />
                          <div>
                            <p className="font-semibold text-red-800">This certificate has been revoked</p>
                            {searchResult.revoked_at && (
                              <p className="text-sm text-red-600">
                                Revoked on: {format(new Date(searchResult.revoked_at), "MMMM d, yyyy")}
                              </p>
                            )}
                            {searchResult.revoked_reason && (
                              <p className="text-sm text-red-600 mt-1">
                                Reason: {searchResult.revoked_reason}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Not Found */}
              {notFound && (
                <Card className="shadow-lg border-0">
                  <CardContent className="py-12 text-center">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gray-100 mb-6">
                      <XCircle className="w-8 h-8 text-gray-400" />
                    </div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">Certificate Not Found</h3>
                    <p className="text-gray-500 max-w-md mx-auto">
                      We couldn't find a certificate with that number. Please check the certificate number and try again.
                    </p>
                  </CardContent>
                </Card>
              )}
            </>
          )}

          {/* Help Text */}
          <div className="mt-8 text-center text-gray-500 text-sm">
            <p>
              The certificate number can be found at the bottom of the certificate document.
            </p>
            <p className="mt-2">
              If you need assistance, please contact{" "}
              <a href={`mailto:${instituteEmail}`} className="text-amber-600 hover:underline">
                {instituteEmail}
              </a>
            </p>
          </div>
        </div>
      </main>
    </div>
    </>
  );
};

export default VerifyCertificate;
