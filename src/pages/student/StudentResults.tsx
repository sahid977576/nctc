import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { 
  BarChart3, 
  TrendingUp, 
  Award, 
  Download, 
  FileText,
  Trophy,
  Target,
  Medal
} from "lucide-react";

// Mock data for results
const mockResults = [
  {
    id: "1",
    examTitle: "HTML & CSS Basics",
    course: "Full Stack Web Development",
    date: "2024-01-15",
    score: 85,
    totalMarks: 100,
    grade: "A",
    rank: 5,
    totalStudents: 50,
    status: "passed",
  },
  {
    id: "2",
    examTitle: "Introduction to Programming",
    course: "Full Stack Web Development",
    date: "2024-01-10",
    score: 92,
    totalMarks: 100,
    grade: "A+",
    rank: 2,
    totalStudents: 50,
    status: "passed",
  },
  {
    id: "3",
    examTitle: "Database Fundamentals",
    course: "Full Stack Web Development",
    date: "2024-01-05",
    score: 78,
    totalMarks: 100,
    grade: "B+",
    rank: 12,
    totalStudents: 50,
    status: "passed",
  },
];

const StudentResults = () => {
  const { profile, isLoading: authLoading } = useAuth();
  const [selectedCourse, setSelectedCourse] = useState("all");

  if (authLoading) {
    return (
      <DashboardLayout role="student" userName={profile?.full_name || "Student"}>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </DashboardLayout>
    );
  }

  const averageScore = mockResults.length > 0
    ? Math.round(mockResults.reduce((sum, r) => sum + r.score, 0) / mockResults.length)
    : 0;

  const highestScore = mockResults.length > 0
    ? Math.max(...mockResults.map(r => r.score))
    : 0;

  const bestRank = mockResults.length > 0
    ? Math.min(...mockResults.map(r => r.rank))
    : 0;

  const getGradeColor = (grade: string) => {
    switch (grade) {
      case "A+":
        return "bg-green-500/10 text-green-600 border-green-500/20";
      case "A":
        return "bg-blue-500/10 text-blue-600 border-blue-500/20";
      case "B+":
      case "B":
        return "bg-yellow-500/10 text-yellow-600 border-yellow-500/20";
      case "C+":
      case "C":
        return "bg-orange-500/10 text-orange-600 border-orange-500/20";
      default:
        return "bg-red-500/10 text-red-600 border-red-500/20";
    }
  };

  return (
    <DashboardLayout role="student" userName={profile?.full_name || "Student"} userSubtitle={profile?.roll_number || ""}>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold">My Results</h1>
            <p className="text-muted-foreground">View your examination results and performance</p>
          </div>
          <div className="flex gap-2">
            <Select value={selectedCourse} onValueChange={setSelectedCourse}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Select Course" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Courses</SelectItem>
                <SelectItem value="webdev">Full Stack Web Development</SelectItem>
              </SelectContent>
            </Select>
            <Button>
              <Download className="w-4 h-4 mr-2" />
              Download Report
            </Button>
          </div>
        </div>

        {/* Performance Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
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

          <Card className="bg-gradient-to-br from-green-500/10 to-green-600/5 border-green-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-green-500/20 flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-green-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{highestScore}%</p>
                  <p className="text-sm text-muted-foreground">Highest Score</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-orange-500/10 to-orange-600/5 border-orange-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-orange-500/20 flex items-center justify-center">
                  <Medal className="w-6 h-6 text-orange-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">#{bestRank}</p>
                  <p className="text-sm text-muted-foreground">Best Rank</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 border-blue-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-blue-500/20 flex items-center justify-center">
                  <FileText className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{mockResults.length}</p>
                  <p className="text-sm text-muted-foreground">Total Exams</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Results Grid */}
        <div className="grid lg:grid-cols-3 gap-4">
          {mockResults.map((result) => (
            <Card key={result.id} className="overflow-hidden hover:shadow-lg transition-shadow">
              <div className={`h-2 ${
                result.score >= 80 ? "bg-green-500" : result.score >= 60 ? "bg-yellow-500" : "bg-red-500"
              }`} />
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-lg">{result.examTitle}</CardTitle>
                    <CardDescription>{result.course}</CardDescription>
                  </div>
                  <Badge className={getGradeColor(result.grade)}>
                    {result.grade}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="text-center">
                    <p className="text-3xl font-bold">{result.score}</p>
                    <p className="text-xs text-muted-foreground">out of {result.totalMarks}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-3xl font-bold flex items-center gap-1">
                      <Trophy className="w-5 h-5 text-orange-500" />
                      #{result.rank}
                    </p>
                    <p className="text-xs text-muted-foreground">of {result.totalStudents} students</p>
                  </div>
                </div>
                <Progress 
                  value={result.score} 
                  className={`h-2 ${
                    result.score >= 80 ? "[&>div]:bg-green-500" : 
                    result.score >= 60 ? "[&>div]:bg-yellow-500" : "[&>div]:bg-red-500"
                  }`}
                />
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="flex-1">View Details</Button>
                  <Button variant="outline" size="sm" className="flex-1">
                    <Download className="w-4 h-4 mr-1" />
                    Download
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Results Table */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5" />
              Detailed Results
            </CardTitle>
            <CardDescription>Complete breakdown of your examination performance</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Exam</TableHead>
                    <TableHead>Course</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-center">Score</TableHead>
                    <TableHead className="text-center">Grade</TableHead>
                    <TableHead className="text-center">Rank</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mockResults.map((result) => (
                    <TableRow key={result.id}>
                      <TableCell className="font-medium">{result.examTitle}</TableCell>
                      <TableCell>{result.course}</TableCell>
                      <TableCell>{new Date(result.date).toLocaleDateString()}</TableCell>
                      <TableCell className="text-center font-semibold">
                        {result.score}/{result.totalMarks}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge className={getGradeColor(result.grade)}>{result.grade}</Badge>
                      </TableCell>
                      <TableCell className="text-center">#{result.rank}</TableCell>
                      <TableCell className="text-center">
                        <Badge className="bg-green-500/10 text-green-600 border-green-500/20">
                          Passed
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm">
                          <Download className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default StudentResults;
