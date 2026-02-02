import { useState, useEffect } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Download, IdCard, Award, Shield, Calendar, User, Hash, 
  FileText, Sparkles
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { format } from "date-fns";
import { toast } from "sonner";
import { generateAdminIDCard } from "@/lib/generateAdminIDCard";
import { generateAdminAuthorizationCertificate } from "@/lib/generateAdminAuthorizationCertificate";
import AdminIDCardPreview from "@/components/admin/AdminIDCardPreview";

const AdminMyDocuments = () => {
  const { user } = useAuth();
  const [adminProfile, setAdminProfile] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [certStyle, setCertStyle] = useState<"classic" | "modern" | "elegant" | "formal">("classic");

  useEffect(() => {
    if (user) {
      fetchAdminProfile();
    }
  }, [user]);

  const fetchAdminProfile = async () => {
    try {
      const { data: profile, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", user?.id)
        .single();

      if (error) throw error;
      setAdminProfile(profile);
    } catch (error) {
      console.error("Error fetching admin profile:", error);
      toast.error("Failed to load profile");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadIDCard = async () => {
    if (!adminProfile) return;
    
    setIsGenerating(true);
    try {
      await generateAdminIDCard({
        adminName: adminProfile.full_name,
        adminId: adminProfile.employee_id || `NCTC-ADM-${new Date().getFullYear()}-0001`,
        designation: "Administrator",
        email: adminProfile.email,
        phone: adminProfile.phone,
        photoUrl: adminProfile.avatar_url,
        validFrom: format(new Date(), "MMM yyyy"),
        validUntil: format(new Date(new Date().setFullYear(new Date().getFullYear() + 1)), "MMM yyyy"),
      });
      toast.success("ID Card downloaded successfully!");
    } catch (error) {
      console.error("Error generating ID card:", error);
      toast.error("Failed to generate ID card");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadCertificate = async () => {
    if (!adminProfile) return;
    
    setIsGenerating(true);
    try {
      const certNumber = `NCTC-ADMCERT-${new Date().getFullYear()}-${Date.now().toString().slice(-5)}`;
      
      await generateAdminAuthorizationCertificate({
        adminName: adminProfile.full_name,
        adminId: adminProfile.employee_id || `NCTC-ADM-${new Date().getFullYear()}-0001`,
        designation: "Administrator",
        photoUrl: adminProfile.avatar_url,
        dateOfJoining: adminProfile.created_at,
        issueDate: new Date().toISOString(),
        certificateNumber: certNumber,
      }, certStyle);
      toast.success("Authorization Certificate downloaded successfully!");
    } catch (error) {
      console.error("Error generating certificate:", error);
      toast.error("Failed to generate certificate");
    } finally {
      setIsGenerating(false);
    }
  };

  if (isLoading) {
    return (
      <DashboardLayout role="admin" userName={adminProfile?.full_name || "Admin"}>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="admin" userName={adminProfile?.full_name || "Admin"}>
      <div className="space-y-8 animate-fade-in">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <div className="p-2 rounded-xl bg-gradient-to-br from-violet-500 to-amber-500">
                <FileText className="w-6 h-6 text-white" />
              </div>
              My Documents
            </h1>
            <p className="text-muted-foreground mt-1">
              Download your administrator credentials and certificates
            </p>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Profile Overview */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="w-5 h-5 text-violet-500" />
                Administrator Profile
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col sm:flex-row items-center gap-6">
                <Avatar className="w-24 h-24 border-4 border-violet-500/20">
                  <AvatarImage src={adminProfile?.avatar_url} alt={adminProfile?.full_name} />
                  <AvatarFallback className="text-2xl bg-gradient-to-br from-violet-500 to-amber-500 text-white">
                    {adminProfile?.full_name?.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="text-center sm:text-left space-y-2">
                  <h2 className="text-2xl font-bold">{adminProfile?.full_name}</h2>
                  <div className="flex flex-wrap justify-center sm:justify-start gap-2">
                    <Badge className="bg-violet-500/10 text-violet-600 border-0">
                      <Shield className="w-3 h-3 mr-1" />
                      Administrator
                    </Badge>
                    {adminProfile?.employee_id && (
                      <Badge variant="outline" className="font-mono">
                        <Hash className="w-3 h-3 mr-1" />
                        {adminProfile.employee_id}
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-4 h-4" />
                      Member since {format(new Date(adminProfile?.created_at || new Date()), "MMM yyyy")}
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* ID Card Section */}
          <Card className="overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-violet-500/10 to-amber-500/10">
              <CardTitle className="flex items-center gap-2">
                <IdCard className="w-5 h-5 text-violet-500" />
                Admin Identity Card
              </CardTitle>
              <CardDescription>
                Download your official administrator ID card with QR code for verification
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6 space-y-6">
              <div className="flex justify-center">
                <AdminIDCardPreview
                  adminName={adminProfile?.full_name || "Admin Name"}
                  adminId={adminProfile?.employee_id || `NCTC-ADM-${new Date().getFullYear()}-0001`}
                  designation="Administrator"
                  email={adminProfile?.email}
                  phone={adminProfile?.phone}
                  photoUrl={adminProfile?.avatar_url}
                  validFrom={format(new Date(), "MMM yyyy")}
                  validUntil={format(new Date(new Date().setFullYear(new Date().getFullYear() + 1)), "MMM yyyy")}
                />
              </div>
              <Button 
                onClick={handleDownloadIDCard} 
                disabled={isGenerating}
                className="w-full bg-gradient-to-r from-violet-600 to-amber-500 hover:opacity-90"
              >
                {isGenerating ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                ) : (
                  <Download className="w-4 h-4 mr-2" />
                )}
                Download ID Card (PDF)
              </Button>
            </CardContent>
          </Card>

          {/* Authorization Certificate Section */}
          <Card className="overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-amber-500/10 to-violet-500/10">
              <CardTitle className="flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-500" />
                Authorization Certificate
              </CardTitle>
              <CardDescription>
                Download your official authorization certificate in your preferred style
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6 space-y-6">
              {/* Style Preview Cards */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  { value: "classic", label: "Classic", colors: "from-amber-100 to-amber-50" },
                  { value: "modern", label: "Modern", colors: "from-violet-600 to-violet-400" },
                  { value: "elegant", label: "Elegant", colors: "from-violet-800 to-violet-600" },
                  { value: "formal", label: "Formal", colors: "from-amber-200 to-amber-100" },
                ].map((style) => (
                  <button
                    key={style.value}
                    onClick={() => setCertStyle(style.value as typeof certStyle)}
                    className={`p-4 rounded-xl border-2 transition-all ${
                      certStyle === style.value 
                        ? "border-violet-500 shadow-lg shadow-violet-500/20" 
                        : "border-transparent hover:border-muted"
                    }`}
                  >
                    <div className={`h-16 rounded-lg bg-gradient-to-br ${style.colors} mb-2 flex items-center justify-center`}>
                      <Sparkles className={`w-6 h-6 ${style.value === "modern" || style.value === "elegant" ? "text-white" : "text-violet-600"}`} />
                    </div>
                    <p className="text-sm font-medium">{style.label}</p>
                  </button>
                ))}
              </div>

              <Button 
                onClick={handleDownloadCertificate} 
                disabled={isGenerating}
                className="w-full bg-gradient-to-r from-amber-500 to-violet-600 hover:opacity-90"
              >
                {isGenerating ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                ) : (
                  <Download className="w-4 h-4 mr-2" />
                )}
                Download Certificate (PDF)
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Info Section */}
        <Card className="bg-gradient-to-r from-violet-500/5 to-amber-500/5 border-violet-500/20">
          <CardContent className="py-6">
            <div className="flex items-start gap-4">
              <div className="p-3 rounded-xl bg-violet-500/10">
                <Shield className="w-6 h-6 text-violet-600" />
              </div>
              <div>
                <h3 className="font-semibold mb-1">Document Verification</h3>
                <p className="text-sm text-muted-foreground">
                  All documents include a QR code and barcode that can be scanned to verify authenticity 
                  through our public verification portal at <span className="font-mono text-violet-600">/verify-admin</span>
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default AdminMyDocuments;
