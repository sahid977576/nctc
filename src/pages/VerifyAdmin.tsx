import { useState, useEffect } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  Search, CheckCircle, XCircle, User, Hash, ArrowLeft, Shield, 
  ShieldCheck, Calendar, Mail, Phone
} from "lucide-react";
import { format } from "date-fns";
import QRScanner from "@/components/verification/QRScanner";
import SEOHead from "@/components/SEOHead";

interface AdminData {
  id: string;
  full_name: string;
  employee_id: string;
  avatar_url: string | null;
  email: string | null;
  phone: string | null;
  bio: string | null;
  created_at: string;
}

const VerifyAdmin = () => {
  const [searchParams] = useSearchParams();
  const initialAdminId = searchParams.get("id") || searchParams.get("admin_id") || "";
  
  const [adminId, setAdminId] = useState(initialAdminId);
  const [adminData, setAdminData] = useState<AdminData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const searchAdmin = async (id: string) => {
    if (!id.trim()) {
      setError("Please enter an admin ID");
      return;
    }

    setIsLoading(true);
    setError(null);
    setHasSearched(true);

    try {
      // Get the profile by employee_id
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id, user_id, full_name, employee_id, avatar_url, email, phone, bio, created_at")
        .eq("employee_id", id.trim().toUpperCase())
        .maybeSingle();

      if (profileError) throw profileError;

      if (profileData) {
        // Verify this user has admin role
        const { data: roleData } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", profileData.user_id)
          .eq("role", "admin")
          .maybeSingle();

        if (!roleData) {
          setAdminData(null);
          setError("No admin found with this ID");
          return;
        }

        setAdminData({
          id: profileData.id,
          full_name: profileData.full_name,
          employee_id: profileData.employee_id || "",
          avatar_url: profileData.avatar_url,
          email: profileData.email,
          phone: profileData.phone,
          bio: profileData.bio,
          created_at: profileData.created_at,
        });

        // Send verification notification
        try {
          await supabase.functions.invoke("send-verification-notification", {
            body: {
              type: "admin",
              documentNumber: profileData.employee_id,
              studentName: profileData.full_name,
              verifiedAt: new Date().toISOString(),
            },
          });
        } catch (err) {
          console.error("Failed to send verification notification:", err);
        }
      } else {
        setAdminData(null);
        setError("No admin found with this ID");
      }
    } catch (err: any) {
      console.error("Verification error:", err);
      setError("An error occurred during verification");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerify = () => searchAdmin(adminId);

  useEffect(() => {
    if (initialAdminId) {
      searchAdmin(initialAdminId);
    }
  }, []);

  // JSON-LD for Admin Verification page
  const verifyAdminJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "name": "Administrator Verification - NCTC",
    "description": "Verify administrator identity at National Computer Training Centre",
    "url": "https://nctc.lovable.app/verify-admin",
    "mainEntity": {
      "@type": "Service",
      "name": "Administrator Verification Service",
      "description": "Online verification of administrator identity cards and credentials",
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
        title="Verify Admin ID - NCTC | Administrator Verification Portal"
        description="Verify NCTC administrator credentials instantly. Enter admin ID or scan QR code to authenticate administrator identity. Free online verification service."
        keywords="verify admin ID, NCTC admin verification, administrator ID check, admin identity verification, NCTC administrator credentials"
        canonicalPath="/verify-admin"
        jsonLd={verifyAdminJsonLd}
      />
      <div className="min-h-screen bg-gradient-to-br from-background via-muted/30 to-background overflow-hidden">
        {/* Animated Background Elements */}
        <div className="fixed inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-20 left-10 w-64 h-64 bg-violet-500/5 rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-20 right-10 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl animate-pulse delay-1000" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gradient-to-r from-violet-500/3 to-amber-500/3 rounded-full blur-3xl animate-spin-slow" style={{ animationDuration: '60s' }} />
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
                  <ShieldCheck className="w-5 h-5 text-violet-600" />
                  <div className="absolute -top-1 -right-1 w-2 h-2 bg-green-500 rounded-full animate-ping" />
                  <div className="absolute -top-1 -right-1 w-2 h-2 bg-green-500 rounded-full" />
                </div>
                <span className="font-semibold">NCTC Admin Verification</span>
              </div>
            </div>
          </div>
        </header>

        <div className="container mx-auto px-4 py-12 relative z-10">
          <div className="max-w-xl mx-auto space-y-8">
            {/* Title with Animation */}
            <div className="text-center space-y-4 animate-fade-in">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-violet-600 to-amber-500 shadow-lg shadow-violet-500/30 mb-4">
                <ShieldCheck className="w-10 h-10 text-primary-foreground" />
              </div>
              <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-violet-600 to-amber-500 bg-clip-text text-transparent">
                Verify Administrator
              </h1>
              <p className="text-muted-foreground max-w-md mx-auto">
                Enter an administrator's ID to verify their identity and credentials
              </p>
            </div>

            {/* Search Card */}
            <Card className="shadow-xl border-0 bg-card/80 backdrop-blur-sm animate-scale-in overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-violet-500/5 to-transparent pointer-events-none" />
              <CardHeader className="relative">
                <CardTitle className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-violet-500/10">
                    <Search className="w-5 h-5 text-violet-600" />
                  </div>
                  Admin Lookup
                </CardTitle>
                <CardDescription>
                  Enter the admin ID from the administrator's ID card or certificate
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 relative">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Input
                      placeholder="Enter Admin ID (e.g., NCTC-ADM-2026-0001)"
                      value={adminId}
                      onChange={(e) => setAdminId(e.target.value.toUpperCase())}
                      onKeyDown={(e) => e.key === "Enter" && handleVerify()}
                      className="pr-12 h-12 text-base transition-all focus:ring-2 focus:ring-violet-500/50"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      <Shield className="w-5 h-5 text-muted-foreground/50" />
                    </div>
                  </div>
                  <Button 
                    onClick={handleVerify} 
                    disabled={isLoading}
                    className="h-12 px-6 bg-gradient-to-r from-violet-600 to-amber-500 hover:opacity-90 transition-opacity"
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
                      setAdminId(value.toUpperCase());
                      searchAdmin(value);
                    }}
                    buttonClassName="h-10 bg-violet-500/10 hover:bg-violet-500/20 text-violet-600 border-violet-500/30"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Results */}
            {hasSearched && !isLoading && (
              <div className="animate-fade-in">
                {adminData ? (
                  <Card className="border-0 shadow-2xl overflow-hidden">
                    {/* Success Header */}
                    <div className="bg-gradient-to-r from-violet-600 to-purple-600 px-6 py-5">
                      <div className="flex items-center justify-center gap-3 text-white">
                        <div className="p-2 rounded-full bg-white/20 backdrop-blur-sm">
                          <CheckCircle className="w-6 h-6" />
                        </div>
                        <div className="text-center">
                          <h3 className="text-xl font-bold">Administrator Verified</h3>
                          <p className="text-sm text-white/80">This administrator is registered with NCTC</p>
                        </div>
                      </div>
                    </div>

                    <CardContent className="pt-6 pb-8">
                      {/* Admin Profile */}
                      <div className="flex flex-col items-center mb-8">
                        <div className="relative mb-4">
                          <Avatar className="w-28 h-28 border-4 border-background shadow-xl">
                            <AvatarImage src={adminData.avatar_url || undefined} alt={adminData.full_name} />
                            <AvatarFallback className="text-3xl bg-gradient-to-br from-violet-600 to-amber-500 text-white">
                              {adminData.full_name.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="absolute -bottom-2 -right-2 p-1.5 rounded-full bg-green-500 border-2 border-background">
                            <CheckCircle className="w-4 h-4 text-white" />
                          </div>
                        </div>
                        <h2 className="text-2xl font-bold text-center">{adminData.full_name}</h2>
                        <Badge variant="secondary" className="mt-2 bg-violet-500/10 text-violet-600 border-0">
                          <ShieldCheck className="w-3 h-3 mr-1" />
                          Verified Administrator
                        </Badge>
                      </div>

                      {/* Details Grid */}
                      <div className="grid gap-4 mb-6">
                        {/* Admin ID */}
                        <div className="p-4 rounded-xl bg-gradient-to-r from-violet-500/5 to-amber-500/5 border border-violet-500/20">
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-violet-500/10">
                              <Hash className="w-5 h-5 text-violet-600" />
                            </div>
                            <div>
                              <p className="text-xs text-muted-foreground uppercase tracking-wider">Admin ID</p>
                              <p className="font-mono font-bold text-lg text-violet-600">{adminData.employee_id}</p>
                            </div>
                          </div>
                        </div>

                        {/* Contact Info */}
                        <div className="grid sm:grid-cols-2 gap-4">
                          {adminData.email && (
                            <div className="p-4 rounded-xl bg-muted/50 flex items-center gap-3">
                              <div className="p-2 rounded-lg bg-blue-500/10">
                                <Mail className="w-4 h-4 text-blue-500" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs text-muted-foreground">Email</p>
                                <p className="font-medium truncate">{adminData.email}</p>
                              </div>
                            </div>
                          )}
                          {adminData.phone && (
                            <div className="p-4 rounded-xl bg-muted/50 flex items-center gap-3">
                              <div className="p-2 rounded-lg bg-green-500/10">
                                <Phone className="w-4 h-4 text-green-500" />
                              </div>
                              <div>
                                <p className="text-xs text-muted-foreground">Phone</p>
                                <p className="font-medium">{adminData.phone}</p>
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
                            <p className="font-medium">{format(new Date(adminData.created_at), "MMMM d, yyyy")}</p>
                          </div>
                        </div>

                        {/* Bio */}
                        {adminData.bio && (
                          <div className="p-4 rounded-xl bg-muted/50">
                            <p className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
                              <User className="w-3 h-3" /> About
                            </p>
                            <p className="text-sm leading-relaxed">{adminData.bio}</p>
                          </div>
                        )}
                      </div>

                      <div className="text-center text-sm text-muted-foreground">
                        <p>Verification performed on {format(new Date(), "PPpp")}</p>
                      </div>
                    </CardContent>
                  </Card>
                ) : error ? (
                  <Card className="border-0 shadow-xl overflow-hidden">
                    <div className="bg-gradient-to-r from-red-500 to-rose-600 px-6 py-5">
                      <div className="flex items-center justify-center gap-3 text-white">
                        <div className="p-2 rounded-full bg-white/20 backdrop-blur-sm">
                          <XCircle className="w-6 h-6" />
                        </div>
                        <div className="text-center">
                          <h3 className="text-xl font-bold">Not Found</h3>
                          <p className="text-sm text-white/80">{error}</p>
                        </div>
                      </div>
                    </div>
                    <CardContent className="py-8">
                      <div className="text-center space-y-4">
                        <p className="text-muted-foreground">
                          The admin ID you entered could not be verified in our system.
                        </p>
                        <Button 
                          variant="outline" 
                          onClick={() => {
                            setAdminId("");
                            setHasSearched(false);
                            setError(null);
                          }}
                        >
                          Try Another ID
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default VerifyAdmin;
