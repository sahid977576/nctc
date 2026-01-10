import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Award, 
  Download, 
  Share2, 
  Eye,
  CheckCircle,
  Clock,
  FileText,
  ExternalLink,
  Shield
} from "lucide-react";

// Mock data for certificates
const mockCertificates = [
  {
    id: "1",
    title: "Full Stack Web Development",
    type: "Course Completion",
    issueDate: "2024-01-20",
    credentialId: "NCTC-2024-001234",
    status: "issued",
    grade: "A",
    skills: ["HTML", "CSS", "JavaScript", "React", "Node.js"],
  },
];

const mockPendingCertificates = [
  {
    id: "2",
    title: "Advanced JavaScript",
    type: "Course Completion",
    progress: 75,
    status: "in_progress",
    estimatedCompletion: "2024-03-15",
  },
];

const StudentCertificates = () => {
  const { profile, isLoading: authLoading } = useAuth();

  if (authLoading) {
    return (
      <DashboardLayout role="student" userName={profile?.full_name || "Student"}>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="student" userName={profile?.full_name || "Student"} userSubtitle={profile?.roll_number || ""}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-display font-bold">My Certificates</h1>
          <p className="text-muted-foreground">View and download your earned certificates</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="bg-gradient-to-br from-yellow-500/10 to-yellow-600/5 border-yellow-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-yellow-500/20 flex items-center justify-center">
                  <Award className="w-6 h-6 text-yellow-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{mockCertificates.length}</p>
                  <p className="text-sm text-muted-foreground">Earned Certificates</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 border-blue-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-blue-500/20 flex items-center justify-center">
                  <Clock className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{mockPendingCertificates.length}</p>
                  <p className="text-sm text-muted-foreground">In Progress</p>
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
                  <p className="text-2xl font-bold">{mockCertificates.length}</p>
                  <p className="text-sm text-muted-foreground">Verified</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Certificates Tabs */}
        <Tabs defaultValue="earned" className="space-y-4">
          <TabsList className="grid w-full grid-cols-2 lg:w-auto lg:inline-grid">
            <TabsTrigger value="earned">Earned Certificates</TabsTrigger>
            <TabsTrigger value="progress">In Progress</TabsTrigger>
          </TabsList>

          <TabsContent value="earned" className="space-y-4">
            {mockCertificates.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center">
                  <Award className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="font-semibold mb-2">No Certificates Yet</h3>
                  <p className="text-muted-foreground mb-4">Complete a course to earn your first certificate.</p>
                  <Button>Browse Courses</Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid md:grid-cols-2 gap-6">
                {mockCertificates.map((cert) => (
                  <Card key={cert.id} className="overflow-hidden">
                    {/* Certificate Preview */}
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
                        <p className="text-xl font-semibold mt-2">{cert.title}</p>
                      </div>
                    </div>
                    
                    <CardContent className="p-6 space-y-4">
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-muted-foreground">Issue Date</p>
                          <p className="font-medium">{new Date(cert.issueDate).toLocaleDateString()}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Credential ID</p>
                          <p className="font-mono font-medium text-xs">{cert.credentialId}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Type</p>
                          <p className="font-medium">{cert.type}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Grade</p>
                          <Badge className="bg-green-500/10 text-green-600 border-green-500/20">
                            {cert.grade}
                          </Badge>
                        </div>
                      </div>

                      <div>
                        <p className="text-sm text-muted-foreground mb-2">Skills</p>
                        <div className="flex flex-wrap gap-2">
                          {cert.skills.map((skill) => (
                            <Badge key={skill} variant="secondary" className="text-xs">
                              {skill}
                            </Badge>
                          ))}
                        </div>
                      </div>

                      <div className="flex gap-2 pt-2">
                        <Button className="flex-1">
                          <Download className="w-4 h-4 mr-2" />
                          Download PDF
                        </Button>
                        <Button variant="outline">
                          <Eye className="w-4 h-4 mr-2" />
                          View
                        </Button>
                        <Button variant="outline">
                          <Share2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="progress" className="space-y-4">
            {mockPendingCertificates.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center">
                  <Clock className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="font-semibold mb-2">No Courses In Progress</h3>
                  <p className="text-muted-foreground">Enroll in a course to start working towards a certificate.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4">
                {mockPendingCertificates.map((cert) => (
                  <Card key={cert.id} className="overflow-hidden">
                    <CardContent className="p-6">
                      <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                        <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-blue-500/20 to-blue-600/10 flex items-center justify-center shrink-0">
                          <FileText className="w-8 h-8 text-blue-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-4 mb-2">
                            <div>
                              <h3 className="font-semibold text-lg">{cert.title}</h3>
                              <p className="text-sm text-muted-foreground">{cert.type}</p>
                            </div>
                            <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/20">
                              <Clock className="w-3 h-3 mr-1" />
                              In Progress
                            </Badge>
                          </div>
                          <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                              <span>Progress</span>
                              <span className="font-medium">{cert.progress}%</span>
                            </div>
                            <div className="w-full bg-secondary rounded-full h-2">
                              <div 
                                className="bg-blue-500 h-2 rounded-full transition-all"
                                style={{ width: `${cert.progress}%` }}
                              />
                            </div>
                            <p className="text-xs text-muted-foreground">
                              Estimated completion: {new Date(cert.estimatedCompletion).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <Button>
                          Continue Course
                          <ExternalLink className="w-4 h-4 ml-2" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default StudentCertificates;
