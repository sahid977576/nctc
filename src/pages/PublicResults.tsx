import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/landing/Navbar";
import Footer from "@/components/landing/Footer";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Search, Download, GraduationCap, FileText, Award, X } from "lucide-react";
import { format } from "date-fns";
import { generateMarksheetPDF } from "@/lib/generateMarksheetPDF";
import { useToast } from "@/hooks/use-toast";

// Mask name: S*h*d for "Sahid" — show first, middle, last; mask others
const maskName = (name: string): string => {
  return name
    .split(" ")
    .map((word) => {
      if (word.length <= 2) return word;
      if (word.length === 3) return word[0] + "*" + word[2];
      const chars = word.split("");
      const mid = Math.floor(chars.length / 2);
      return chars
        .map((c, i) => (i === 0 || i === mid || i === chars.length - 1 ? c : "*"))
        .join("");
    })
    .join(" ");
};

const getGrade = (percentage: number): string => {
  if (percentage >= 90) return "A+";
  if (percentage >= 80) return "A";
  if (percentage >= 70) return "B+";
  if (percentage >= 60) return "B";
  if (percentage >= 50) return "C";
  if (percentage >= 40) return "D";
  return "F";
};

interface ResultRow {
  id: string;
  student_id: string;
  exam_id: string;
  score: number;
  total_marks: number;
  percentage: number;
  passed: boolean;
  status: string;
  submitted_at: string;
  graded_at: string | null;
  marksheet_number: string | null;
  feedback: string | null;
  student_name: string;
  roll_number: string | null;
  registration_number: string | null;
  exam_title: string;
  course_name: string;
}

const PublicResults = () => {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [searched, setSearched] = useState(false);
  const [selectedResult, setSelectedResult] = useState<ResultRow | null>(null);
  const [downloading, setDownloading] = useState(false);

  const { data: results = [], isLoading, refetch } = useQuery({
    queryKey: ["public-results", searchQuery],
    queryFn: async () => {
      if (!searchQuery.trim()) return [];

      // Fetch graded submissions
      const { data: submissions, error } = await supabase
        .from("exam_submissions")
        .select("id, student_id, exam_id, score, total_marks, percentage, passed, status, submitted_at, graded_at, marksheet_number, feedback")
        .eq("status", "graded")
        .limit(100);

      if (error) throw error;
      if (!submissions?.length) return [];

      const studentIds = [...new Set(submissions.map((s) => s.student_id))];
      const examIds = [...new Set(submissions.map((s) => s.exam_id))];

      const [{ data: profiles }, { data: exams }] = await Promise.all([
        supabase.from("profiles").select("id, full_name, roll_number, registration_number").in("id", studentIds),
        supabase.from("exams").select("id, title, course_id").in("id", examIds),
      ]);

      const profileMap = new Map(profiles?.map((p) => [p.id, p]) || []);
      const examMap = new Map(exams?.map((e) => [e.id, e]) || []);

      // Get course names
      const courseIds = [...new Set(exams?.map((e) => e.course_id).filter(Boolean) || [])];
      const { data: courses } = await supabase.from("courses").select("id, title").in("id", courseIds);
      const courseMap = new Map(courses?.map((c) => [c.id, c.title]) || []);

      const q = searchQuery.toLowerCase().trim();

      return submissions
        .map((sub) => {
          const profile = profileMap.get(sub.student_id);
          const exam = examMap.get(sub.exam_id);
          return {
            ...sub,
            student_name: profile?.full_name || "Unknown",
            roll_number: profile?.roll_number || null,
            registration_number: profile?.registration_number || null,
            exam_title: exam?.title || "Exam",
            course_name: courseMap.get(exam?.course_id) || "Course",
          } as ResultRow;
        })
        .filter((r) => {
          const name = r.student_name.toLowerCase();
          const roll = (r.roll_number || "").toLowerCase();
          const reg = (r.registration_number || "").toLowerCase();
          const marksheet = (r.marksheet_number || "").toLowerCase();
          return name.includes(q) || roll.includes(q) || reg.includes(q) || marksheet.includes(q);
        });
    },
    enabled: false,
  });

  const handleSearch = () => {
    if (!searchQuery.trim()) return;
    setSearched(true);
    setSelectedResult(null);
    refetch();
  };

  const handleDownload = async (result: ResultRow) => {
    setDownloading(true);
    try {
      await generateMarksheetPDF({
        studentName: result.student_name, // Full name on PDF
        rollNumber: result.roll_number || undefined,
        registrationNumber: result.registration_number || undefined,
        courseName: result.course_name,
        examTitle: result.exam_title,
        score: result.score,
        totalMarks: result.total_marks,
        percentage: result.percentage,
        passed: result.passed,
        grade: getGrade(result.percentage),
        submittedAt: result.submitted_at,
        gradedAt: result.graded_at || undefined,
        feedback: result.feedback || undefined,
        marksheetNumber: result.marksheet_number || undefined,
      });
      toast({ title: "Marksheet downloaded successfully!" });
    } catch {
      toast({ title: "Failed to download marksheet", variant: "destructive" });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="pt-24 pb-16 px-4">
        <div className="container mx-auto max-w-4xl">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-2 mb-3">
              <GraduationCap className="h-8 w-8 text-primary" />
              <h1 className="text-3xl font-bold text-foreground">Exam Results</h1>
            </div>
            <p className="text-muted-foreground">
              Search your exam results by name, roll number, registration number, or marksheet number
            </p>
          </div>

          {/* Search */}
          <Card className="mb-8">
            <CardContent className="pt-6">
              <div className="flex gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Enter name, roll number, or marksheet number..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                    className="pl-9"
                  />
                </div>
                <Button onClick={handleSearch} disabled={isLoading || !searchQuery.trim()}>
                  {isLoading ? "Searching..." : "Search"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Selected Result - Marksheet View */}
          {selectedResult && (
            <Card className="mb-8 border-2 border-primary/20">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Marksheet Preview
                </CardTitle>
                <Button variant="ghost" size="icon" onClick={() => setSelectedResult(null)}>
                  <X className="h-4 w-4" />
                </Button>
              </CardHeader>
              <CardContent>
                <div className="border rounded-lg p-6 bg-card space-y-6">
                  {/* Header */}
                  <div className="text-center border-b pb-4">
                    <h2 className="text-xl font-bold text-primary">NATIONAL COMPUTER TRAINING CENTRE</h2>
                    <p className="text-sm text-muted-foreground">Statement of Marks</p>
                    {selectedResult.marksheet_number && (
                      <Badge variant="outline" className="mt-2">{selectedResult.marksheet_number}</Badge>
                    )}
                  </div>

                  {/* Student Info */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground">Student Name:</span>
                      <span className="ml-2 font-semibold">{maskName(selectedResult.student_name)}</span>
                    </div>
                    {selectedResult.roll_number && (
                      <div>
                        <span className="text-muted-foreground">Roll Number:</span>
                        <span className="ml-2 font-semibold">{selectedResult.roll_number}</span>
                      </div>
                    )}
                    {selectedResult.registration_number && (
                      <div>
                        <span className="text-muted-foreground">Reg. Number:</span>
                        <span className="ml-2 font-semibold">{selectedResult.registration_number}</span>
                      </div>
                    )}
                    <div>
                      <span className="text-muted-foreground">Course:</span>
                      <span className="ml-2 font-semibold">{selectedResult.course_name}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Examination:</span>
                      <span className="ml-2 font-semibold">{selectedResult.exam_title}</span>
                    </div>
                    {selectedResult.graded_at && (
                      <div>
                        <span className="text-muted-foreground">Date:</span>
                        <span className="ml-2 font-semibold">
                          {format(new Date(selectedResult.graded_at), "dd MMM yyyy")}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Marks Table */}
                  <div className="border rounded-lg overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-primary/10">
                        <tr>
                          <th className="px-4 py-3 text-left font-semibold">Subject</th>
                          <th className="px-4 py-3 text-center font-semibold">Marks Obtained</th>
                          <th className="px-4 py-3 text-center font-semibold">Total Marks</th>
                          <th className="px-4 py-3 text-center font-semibold">Percentage</th>
                          <th className="px-4 py-3 text-center font-semibold">Grade</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-t">
                          <td className="px-4 py-3">{selectedResult.exam_title}</td>
                          <td className="px-4 py-3 text-center font-semibold">{selectedResult.score}</td>
                          <td className="px-4 py-3 text-center">{selectedResult.total_marks}</td>
                          <td className="px-4 py-3 text-center">{selectedResult.percentage?.toFixed(1)}%</td>
                          <td className="px-4 py-3 text-center">
                            <Badge variant={selectedResult.passed ? "default" : "destructive"}>
                              {getGrade(selectedResult.percentage)}
                            </Badge>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* Result Status */}
                  <div className="flex items-center justify-between pt-4 border-t">
                    <div className="flex items-center gap-2">
                      <Award className="h-5 w-5 text-primary" />
                      <span className="font-semibold">Result:</span>
                      <Badge variant={selectedResult.passed ? "default" : "destructive"} className="text-sm">
                        {selectedResult.passed ? "PASSED" : "FAILED"}
                      </Badge>
                    </div>
                    <Button onClick={() => handleDownload(selectedResult)} disabled={downloading}>
                      <Download className="h-4 w-4 mr-2" />
                      {downloading ? "Downloading..." : "Download Marksheet"}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Results List */}
          {searched && !isLoading && results.length === 0 && (
            <Card>
              <CardContent className="py-12 text-center">
                <FileText className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
                <p className="text-muted-foreground">No results found for "{searchQuery}"</p>
                <p className="text-xs text-muted-foreground mt-1">Try searching with roll number or registration number</p>
              </CardContent>
            </Card>
          )}

          {results.length > 0 && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">{results.length} result(s) found</p>
              {results.map((result) => (
                <Card
                  key={result.id}
                  className="cursor-pointer hover:border-primary/30 transition-colors"
                  onClick={() => setSelectedResult(result)}
                >
                  <CardContent className="py-4">
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div className="space-y-1">
                        <p className="font-semibold">{maskName(result.student_name)}</p>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground">
                          {result.roll_number && <span>Roll: {result.roll_number}</span>}
                          <span>{result.course_name}</span>
                          <span>{result.exam_title}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <p className="font-semibold">{result.percentage?.toFixed(1)}%</p>
                          <Badge variant={result.passed ? "default" : "destructive"} className="text-xs">
                            {result.passed ? "PASSED" : "FAILED"}
                          </Badge>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDownload(result);
                          }}
                        >
                          <Download className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default PublicResults;
