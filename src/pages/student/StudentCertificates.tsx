import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Award, Download, Calendar, BookOpen, Medal, Trophy, CheckCircle, Shield } from "lucide-react";
import { format } from "date-fns";
import { generateCertificatePDF } from "@/lib/generateCertificatePDF";

const StudentCertificates = () => {
  const { profile } = useAuth();

  // Fetch certificates
  const { data: certificates = [], isLoading } = useQuery({
    queryKey: ["student-certificates", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return [];
      const { data, error } = await supabase
        .from("certificates")
        .select(`
          *,
          courses (title, description, duration_months)
        `)
        .eq("student_id", profile.id)
        .eq("status", "issued")
        .order("issue_date", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!profile?.id,
  });

  const getGradeColor = (grade: string | null) => {
    switch (grade) {
      case "A+":
      case "A":
        return "text-green-500 bg-green-500/10";
      case "B+":
      case "B":
        return "text-blue-500 bg-blue-500/10";
      case "C":
        return "text-yellow-500 bg-yellow-500/10";
      default:
        return "text-primary bg-primary/10";
    }
  };

  return (
    <DashboardLayout role="student" userName={profile?.full_name || "Student"} userSubtitle={profile?.roll_number || ""}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">My Certificates</h1>
            <p className="text-muted-foreground">View and download your earned certificates</p>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Medal className="w-5 h-5 text-yellow-500" />
            <span className="font-medium">{certificates.length} Certificate{certificates.length !== 1 ? "s" : ""}</span>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="bg-gradient-to-br from-yellow-500/10 to-yellow-600/5 border-yellow-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-yellow-500/20 flex items-center justify-center">
                  <Award className="w-6 h-6 text-yellow-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{certificates.length}</p>
                  <p className="text-sm text-muted-foreground">Earned Certificates</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-500/10 to-green-600/5 border-green-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-green-500/20 flex items-center justify-center">
                  <Shield className="w-6 h-6 text-green-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{certificates.length}</p>
                  <p className="text-sm text-muted-foreground">Verified</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 border-blue-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-blue-500/20 flex items-center justify-center">
                  <BookOpen className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">
                    {certificates.filter((c: any) => c.grade === "A+" || c.grade === "A").length}
                  </p>
                  <p className="text-sm text-muted-foreground">With Distinction</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Certificates List */}
        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : certificates.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Award className="w-16 h-16 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Certificates Yet</h3>
              <p className="text-muted-foreground text-center max-w-md">
                Complete your courses and pass all exams to earn certificates.
                Keep learning and your achievements will be displayed here!
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {certificates.map((cert: any) => (
              <Card key={cert.id} className="overflow-hidden group hover:shadow-lg transition-shadow">
                {/* Certificate Preview Header */}
                <div className="relative bg-gradient-to-br from-yellow-400 via-yellow-500 to-orange-500 p-8 text-white">
                  <div className="absolute top-4 right-4">
                    <Badge className="bg-white/20 text-white border-white/30">
                      <CheckCircle className="w-3 h-3 mr-1" />
                      Verified
                    </Badge>
                  </div>
                  <div className="text-center">
                    <Award className="w-16 h-16 mx-auto mb-4 opacity-80" />
                    <h3 className="text-lg font-bold uppercase tracking-wider mb-1">Certificate of Completion</h3>
                    <p className="text-sm opacity-80">This is to certify that</p>
                    <p className="text-2xl font-bold my-2">{profile?.full_name}</p>
                    <p className="text-sm opacity-80">has successfully completed</p>
                    <p className="text-xl font-semibold mt-2">{cert.courses?.title}</p>
                  </div>
                </div>

                <CardContent className="pt-6">
                  {/* Certificate Details */}
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div className="flex items-center gap-2 text-sm">
                      <Calendar className="w-4 h-4 text-muted-foreground" />
                      <span>
                        <span className="text-muted-foreground">Issued: </span>
                        {format(new Date(cert.issue_date), "PP")}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <BookOpen className="w-4 h-4 text-muted-foreground" />
                      <span>
                        <span className="text-muted-foreground">Duration: </span>
                        {cert.courses?.duration_months} months
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-muted-foreground">Certificate No.</p>
                      <p className="font-mono text-sm font-medium">{cert.certificate_number}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {cert.grade && (
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold ${getGradeColor(cert.grade)}`}>
                          {cert.grade}
                        </div>
                      )}
                      {cert.final_score && (
                        <Badge variant="secondary">{cert.final_score.toFixed(1)}%</Badge>
                      )}
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="gap-2"
                        onClick={async () => {
                          await generateCertificatePDF({
                            studentName: profile?.full_name || "Student",
                            courseName: cert.courses?.title || "Course",
                            courseDuration: cert.courses?.duration_months,
                            certificateNumber: cert.certificate_number,
                            issueDate: cert.issue_date,
                            grade: cert.grade,
                            finalScore: cert.final_score,
                            rollNumber: profile?.roll_number || undefined,
                            registrationNumber: profile?.registration_number || undefined,
                          });
                        }}
                      >
                        <Download className="w-4 h-4" />
                        Download
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Achievement Banner */}
        {certificates.length > 0 && (
          <Card className="bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20">
            <CardContent className="py-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-full bg-primary/10">
                    <Trophy className="w-8 h-8 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold">Congratulations on your achievements!</h3>
                    <p className="text-sm text-muted-foreground">
                      You've earned {certificates.length} certificate{certificates.length > 1 ? "s" : ""}. Keep up the great work!
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
};

export default StudentCertificates;