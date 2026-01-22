import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { 
  Search, 
  TrendingUp, 
  Brain, 
  Trophy, 
  BookOpen, 
  Calendar,
  ChevronRight,
  BarChart3
} from "lucide-react";
import { format, subDays } from "date-fns";

interface StudentPerformanceViewerProps {
  teacherId?: string;
  isAdmin?: boolean;
}

export const StudentPerformanceViewer = ({ teacherId, isAdmin }: StudentPerformanceViewerProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<any>(null);

  const { data: students = [], isLoading } = useQuery({
    queryKey: ["teacher-students-performance", teacherId, isAdmin],
    queryFn: async () => {
      let query = supabase
        .from("profiles")
        .select(`
          id,
          user_id,
          full_name,
          avatar_url,
          roll_number
        `);

      // If teacher, only get students from their courses
      if (teacherId && !isAdmin) {
        const { data: courses } = await supabase
          .from("courses")
          .select("id")
          .eq("teacher_id", teacherId);

        if (!courses || courses.length === 0) return [];

        const courseIds = courses.map(c => c.id);

        const { data: enrollments } = await supabase
          .from("enrollments")
          .select("student_id")
          .in("course_id", courseIds)
          .eq("status", "active");

        if (!enrollments) return [];

        const studentIds = [...new Set(enrollments.map(e => e.student_id))];

        const { data: studentProfiles } = await supabase
          .from("profiles")
          .select("id, user_id, full_name, avatar_url, roll_number")
          .in("id", studentIds);

        return studentProfiles || [];
      }

      // For admin, get all students
      const { data: studentRoles } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "student");

      if (!studentRoles) return [];

      const studentUserIds = studentRoles.map(r => r.user_id);

      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, user_id, full_name, avatar_url, roll_number")
        .in("user_id", studentUserIds);

      return profiles || [];
    },
    enabled: !!teacherId || isAdmin,
  });

  const { data: studentDetails } = useQuery({
    queryKey: ["student-performance-details", selectedStudent?.id],
    queryFn: async () => {
      if (!selectedStudent) return null;

      const thirtyDaysAgo = subDays(new Date(), 30).toISOString();

      // Get daily assignments
      const { data: assignments } = await supabase
        .from("daily_assignments")
        .select("*")
        .eq("student_id", selectedStudent.id)
        .gte("created_at", thirtyDaysAgo)
        .order("assignment_date", { ascending: false });

      // Get exam submissions
      const { data: examSubmissions } = await supabase
        .from("exam_submissions")
        .select("*, exams(title)")
        .eq("student_id", selectedStudent.id)
        .eq("status", "graded");

      // Get lesson progress
      const { data: progress } = await supabase
        .from("student_progress")
        .select("*, lessons(title)")
        .eq("student_id", selectedStudent.id);

      // Calculate stats
      const completedAssignments = assignments?.filter(a => a.status === "completed") || [];
      const avgDailyScore = completedAssignments.length > 0
        ? Math.round(completedAssignments.reduce((sum, a) => sum + (a.ai_score || 0), 0) / completedAssignments.length)
        : 0;

      const avgExamScore = examSubmissions && examSubmissions.length > 0
        ? Math.round(examSubmissions.reduce((sum, e) => sum + (e.percentage || 0), 0) / examSubmissions.length)
        : 0;

      const completedLessons = progress?.filter(p => p.completed).length || 0;
      const totalLessons = progress?.length || 0;

      // Recent assignments
      const recentAssignments = completedAssignments.slice(0, 5).map(a => ({
        date: a.assignment_date,
        score: a.ai_score,
        feedback: a.ai_feedback,
      }));

      return {
        avgDailyScore,
        avgExamScore,
        completedLessons,
        totalLessons,
        totalAssignments: completedAssignments.length,
        examsPassed: examSubmissions?.filter(e => e.passed).length || 0,
        totalExams: examSubmissions?.length || 0,
        recentAssignments,
        recentExams: examSubmissions?.slice(0, 5) || [],
      };
    },
    enabled: !!selectedStudent,
  });

  const filteredStudents = students.filter(s =>
    s.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.roll_number?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-primary" />
          Student Performance
        </CardTitle>
        <CardDescription>View detailed performance analytics for students</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search students..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>

        {isLoading ? (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mx-auto" />
          </div>
        ) : (
          <ScrollArea className="h-[400px]">
            <div className="space-y-2">
              {filteredStudents.map((student) => (
                <Dialog key={student.id}>
                  <DialogTrigger asChild>
                    <div
                      className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted cursor-pointer transition-colors"
                      onClick={() => setSelectedStudent(student)}
                    >
                      <div className="flex items-center gap-3">
                        <Avatar className="h-10 w-10">
                          <AvatarImage src={student.avatar_url || undefined} />
                          <AvatarFallback className="bg-primary/10">
                            {student.full_name?.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium">{student.full_name}</p>
                          <p className="text-xs text-muted-foreground">{student.roll_number}</p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-muted-foreground" />
                    </div>
                  </DialogTrigger>
                  <DialogContent className="max-w-2xl">
                    <DialogHeader>
                      <DialogTitle className="flex items-center gap-3">
                        <Avatar className="h-10 w-10">
                          <AvatarImage src={student.avatar_url || undefined} />
                          <AvatarFallback>{student.full_name?.charAt(0)}</AvatarFallback>
                        </Avatar>
                        <div>
                          <p>{student.full_name}</p>
                          <p className="text-sm font-normal text-muted-foreground">{student.roll_number}</p>
                        </div>
                      </DialogTitle>
                    </DialogHeader>

                    {studentDetails ? (
                      <div className="space-y-6">
                        {/* Stats Grid */}
                        <div className="grid grid-cols-4 gap-4">
                          <div className="text-center p-3 rounded-lg bg-primary/10">
                            <Brain className="w-5 h-5 mx-auto mb-1 text-primary" />
                            <p className="text-xl font-bold">{studentDetails.avgDailyScore}%</p>
                            <p className="text-xs text-muted-foreground">Daily Avg</p>
                          </div>
                          <div className="text-center p-3 rounded-lg bg-green-500/10">
                            <Trophy className="w-5 h-5 mx-auto mb-1 text-green-500" />
                            <p className="text-xl font-bold">{studentDetails.avgExamScore}%</p>
                            <p className="text-xs text-muted-foreground">Exam Avg</p>
                          </div>
                          <div className="text-center p-3 rounded-lg bg-blue-500/10">
                            <BookOpen className="w-5 h-5 mx-auto mb-1 text-blue-500" />
                            <p className="text-xl font-bold">{studentDetails.completedLessons}/{studentDetails.totalLessons}</p>
                            <p className="text-xs text-muted-foreground">Lessons</p>
                          </div>
                          <div className="text-center p-3 rounded-lg bg-orange-500/10">
                            <Calendar className="w-5 h-5 mx-auto mb-1 text-orange-500" />
                            <p className="text-xl font-bold">{studentDetails.totalAssignments}</p>
                            <p className="text-xs text-muted-foreground">Assignments</p>
                          </div>
                        </div>

                        {/* Recent Daily Assignments */}
                        {studentDetails.recentAssignments.length > 0 && (
                          <div>
                            <h4 className="font-medium mb-3 flex items-center gap-2">
                              <Brain className="w-4 h-4" /> Recent Daily Assignments
                            </h4>
                            <div className="space-y-2">
                              {studentDetails.recentAssignments.map((a: any, idx: number) => (
                                <div key={idx} className="flex items-center justify-between p-2 rounded bg-muted/50">
                                  <span className="text-sm">{format(new Date(a.date), "MMM d, yyyy")}</span>
                                  <Badge variant={a.score >= 60 ? "default" : "secondary"}>
                                    {a.score}%
                                  </Badge>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Recent Exams */}
                        {studentDetails.recentExams.length > 0 && (
                          <div>
                            <h4 className="font-medium mb-3 flex items-center gap-2">
                              <Trophy className="w-4 h-4" /> Recent Exams
                            </h4>
                            <div className="space-y-2">
                              {studentDetails.recentExams.map((e: any) => (
                                <div key={e.id} className="flex items-center justify-between p-2 rounded bg-muted/50">
                                  <span className="text-sm">{(e.exams as any)?.title}</span>
                                  <div className="flex items-center gap-2">
                                    <Badge variant={e.passed ? "default" : "destructive"}>
                                      {e.percentage?.toFixed(0)}%
                                    </Badge>
                                    {e.passed && <Trophy className="w-3 h-3 text-yellow-500" />}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Progress */}
                        <div>
                          <div className="flex justify-between mb-2">
                            <span className="text-sm">Overall Course Progress</span>
                            <span className="text-sm font-medium">
                              {studentDetails.totalLessons > 0
                                ? Math.round((studentDetails.completedLessons / studentDetails.totalLessons) * 100)
                                : 0}%
                            </span>
                          </div>
                          <Progress
                            value={
                              studentDetails.totalLessons > 0
                                ? (studentDetails.completedLessons / studentDetails.totalLessons) * 100
                                : 0
                            }
                            className="h-2"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-8">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mx-auto" />
                      </div>
                    )}
                  </DialogContent>
                </Dialog>
              ))}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
};
