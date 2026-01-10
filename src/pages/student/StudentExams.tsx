import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  FileText, 
  Clock, 
  Calendar, 
  CheckCircle, 
  AlertCircle, 
  PlayCircle,
  Trophy,
  Target,
  BookOpen
} from "lucide-react";

// Mock data for exams (would come from database)
const mockUpcomingExams = [
  {
    id: "1",
    title: "Web Development Fundamentals",
    course: "Full Stack Web Development",
    date: "2024-02-15",
    time: "10:00 AM",
    duration: 120,
    totalMarks: 100,
    status: "upcoming",
  },
  {
    id: "2",
    title: "JavaScript Advanced Concepts",
    course: "Full Stack Web Development",
    date: "2024-02-20",
    time: "02:00 PM",
    duration: 90,
    totalMarks: 100,
    status: "upcoming",
  },
];

const mockCompletedExams = [
  {
    id: "3",
    title: "HTML & CSS Basics",
    course: "Full Stack Web Development",
    date: "2024-01-15",
    score: 85,
    totalMarks: 100,
    status: "passed",
  },
  {
    id: "4",
    title: "Introduction to Programming",
    course: "Full Stack Web Development",
    date: "2024-01-10",
    score: 92,
    totalMarks: 100,
    status: "passed",
  },
];

const StudentExams = () => {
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

  const averageScore = mockCompletedExams.length > 0
    ? Math.round(mockCompletedExams.reduce((sum, e) => sum + e.score, 0) / mockCompletedExams.length)
    : 0;

  return (
    <DashboardLayout role="student" userName={profile?.full_name || "Student"} userSubtitle={profile?.roll_number || ""}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-display font-bold">Examinations</h1>
          <p className="text-muted-foreground">View and manage your examinations</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 border-blue-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-blue-500/20 flex items-center justify-center">
                  <Calendar className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{mockUpcomingExams.length}</p>
                  <p className="text-sm text-muted-foreground">Upcoming Exams</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-500/10 to-green-600/5 border-green-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-green-500/20 flex items-center justify-center">
                  <CheckCircle className="w-6 h-6 text-green-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{mockCompletedExams.length}</p>
                  <p className="text-sm text-muted-foreground">Completed</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-purple-500/10 to-purple-600/5 border-purple-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-purple-500/20 flex items-center justify-center">
                  <Target className="w-6 h-6 text-purple-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{averageScore}%</p>
                  <p className="text-sm text-muted-foreground">Average Score</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-orange-500/10 to-orange-600/5 border-orange-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-orange-500/20 flex items-center justify-center">
                  <Trophy className="w-6 h-6 text-orange-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{mockCompletedExams.filter(e => e.status === "passed").length}</p>
                  <p className="text-sm text-muted-foreground">Passed</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Exams Tabs */}
        <Tabs defaultValue="upcoming" className="space-y-4">
          <TabsList className="grid w-full grid-cols-2 lg:w-auto lg:inline-grid">
            <TabsTrigger value="upcoming">Upcoming Exams</TabsTrigger>
            <TabsTrigger value="completed">Completed Exams</TabsTrigger>
          </TabsList>

          <TabsContent value="upcoming" className="space-y-4">
            {mockUpcomingExams.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center">
                  <Calendar className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="font-semibold mb-2">No Upcoming Exams</h3>
                  <p className="text-muted-foreground">You don't have any scheduled exams.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4">
                {mockUpcomingExams.map((exam) => (
                  <Card key={exam.id} className="overflow-hidden hover:shadow-lg transition-shadow">
                    <CardContent className="p-6">
                      <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                        <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-blue-500/20 to-blue-600/10 flex items-center justify-center shrink-0">
                          <FileText className="w-8 h-8 text-blue-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-4 mb-2">
                            <div>
                              <h3 className="font-semibold text-lg">{exam.title}</h3>
                              <p className="text-sm text-muted-foreground flex items-center gap-1">
                                <BookOpen className="w-4 h-4" />
                                {exam.course}
                              </p>
                            </div>
                            <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/20">
                              Upcoming
                            </Badge>
                          </div>
                          <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Calendar className="w-4 h-4" />
                              {new Date(exam.date).toLocaleDateString()}
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock className="w-4 h-4" />
                              {exam.time}
                            </span>
                            <span className="flex items-center gap-1">
                              <AlertCircle className="w-4 h-4" />
                              {exam.duration} minutes
                            </span>
                            <span className="flex items-center gap-1">
                              <Target className="w-4 h-4" />
                              Total Marks: {exam.totalMarks}
                            </span>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button variant="outline">View Syllabus</Button>
                          <Button disabled>
                            <PlayCircle className="w-4 h-4 mr-2" />
                            Start Exam
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="completed" className="space-y-4">
            {mockCompletedExams.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center">
                  <CheckCircle className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="font-semibold mb-2">No Completed Exams</h3>
                  <p className="text-muted-foreground">Your completed exams will appear here.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4">
                {mockCompletedExams.map((exam) => (
                  <Card key={exam.id} className="overflow-hidden">
                    <CardContent className="p-6">
                      <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                        <div className={`w-16 h-16 rounded-xl flex items-center justify-center shrink-0 ${
                          exam.status === "passed" 
                            ? "bg-green-500/20" 
                            : "bg-red-500/20"
                        }`}>
                          {exam.status === "passed" ? (
                            <CheckCircle className="w-8 h-8 text-green-600" />
                          ) : (
                            <AlertCircle className="w-8 h-8 text-red-600" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-4 mb-2">
                            <div>
                              <h3 className="font-semibold text-lg">{exam.title}</h3>
                              <p className="text-sm text-muted-foreground">{exam.course}</p>
                            </div>
                            <Badge className={
                              exam.status === "passed"
                                ? "bg-green-500/10 text-green-600 border-green-500/20"
                                : "bg-red-500/10 text-red-600 border-red-500/20"
                            }>
                              {exam.status === "passed" ? "Passed" : "Failed"}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-4 text-sm text-muted-foreground mb-3">
                            <span className="flex items-center gap-1">
                              <Calendar className="w-4 h-4" />
                              {new Date(exam.date).toLocaleDateString()}
                            </span>
                          </div>
                          <div className="space-y-1">
                            <div className="flex justify-between text-sm">
                              <span>Score</span>
                              <span className="font-semibold">{exam.score}/{exam.totalMarks}</span>
                            </div>
                            <Progress 
                              value={(exam.score / exam.totalMarks) * 100} 
                              className={`h-2 ${exam.score >= 40 ? "[&>div]:bg-green-500" : "[&>div]:bg-red-500"}`}
                            />
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button variant="outline">View Details</Button>
                          <Button variant="outline">Download Result</Button>
                        </div>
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

export default StudentExams;
