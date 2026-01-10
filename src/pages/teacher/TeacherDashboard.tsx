import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  BookOpen, 
  Users, 
  Clock,
  Calendar,
  MoreVertical
} from "lucide-react";

const myCourses = [
  { 
    id: 1, 
    name: "Full Stack Development", 
    students: 48, 
    schedule: "Mon, Wed, Fri - 10:00 AM",
    progress: 65 
  },
  { 
    id: 2, 
    name: "Web Design", 
    students: 32, 
    schedule: "Tue, Thu - 2:00 PM",
    progress: 45 
  },
];

const recentStudents = [
  { name: "Rahul Kumar", rollNo: "NCTC-2025-042", course: "Full Stack Dev", attendance: "92%" },
  { name: "Priya Singh", rollNo: "NCTC-2025-038", course: "Full Stack Dev", attendance: "88%" },
  { name: "Amit Sharma", rollNo: "NCTC-2025-035", course: "Web Design", attendance: "95%" },
  { name: "Sneha Patel", rollNo: "NCTC-2025-029", course: "Web Design", attendance: "78%" },
];

const TeacherDashboard = () => {
  return (
    <DashboardLayout 
      role="teacher" 
      userName="Dr. Anil Sharma" 
      userSubtitle="Senior Instructor"
    >
      <div className="space-y-6">
        {/* Welcome Header */}
        <div className="p-6 rounded-2xl bg-gradient-teacher text-primary-foreground">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold">Good Morning, Dr. Sharma! 🎓</h1>
              <p className="text-primary-foreground/80 mt-1">
                You have 2 classes scheduled for today
              </p>
            </div>
            <Button className="bg-white/20 hover:bg-white/30 text-primary-foreground">
              <Calendar className="w-4 h-4 mr-2" />
              View Schedule
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid sm:grid-cols-3 gap-4">
          <Card className="border-border/50">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-teacher-primary/10 flex items-center justify-center">
                  <BookOpen className="w-6 h-6 text-teacher-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold font-display">2</p>
                  <p className="text-sm text-muted-foreground">Active Courses</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border/50">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                  <Users className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold font-display">80</p>
                  <p className="text-sm text-muted-foreground">Total Students</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border/50">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-success/10 flex items-center justify-center">
                  <Clock className="w-6 h-6 text-success" />
                </div>
                <div>
                  <p className="text-2xl font-bold font-display">156</p>
                  <p className="text-sm text-muted-foreground">Hours Taught</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* My Courses */}
          <Card className="border-border/50">
            <CardHeader>
              <CardTitle className="font-display">My Courses</CardTitle>
              <CardDescription>Courses you're currently teaching</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {myCourses.map((course) => (
                <div 
                  key={course.id}
                  className="p-4 rounded-xl border border-border/50 hover:border-teacher-primary/30 hover:shadow-md transition-all"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-medium">{course.name}</h3>
                      <p className="text-sm text-muted-foreground">{course.schedule}</p>
                    </div>
                    <button className="p-1 hover:bg-muted rounded">
                      <MoreVertical className="w-5 h-5 text-muted-foreground" />
                    </button>
                  </div>
                  <div className="flex items-center gap-4 mb-3">
                    <Badge variant="secondary" className="bg-teacher-primary/10 text-teacher-primary">
                      <Users className="w-3 h-3 mr-1" />
                      {course.students} students
                    </Badge>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Syllabus Progress</span>
                      <span className="font-medium">{course.progress}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-secondary overflow-hidden">
                      <div 
                        className="h-full rounded-full bg-gradient-teacher transition-all duration-500"
                        style={{ width: `${course.progress}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Student List */}
          <Card className="border-border/50">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="font-display">Recent Students</CardTitle>
                <CardDescription>Students in your courses</CardDescription>
              </div>
              <Button variant="outline" size="sm">View All</Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {recentStudents.map((student, index) => (
                  <div 
                    key={index}
                    className="flex items-center justify-between p-3 rounded-xl bg-muted/50 hover:bg-muted transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-teacher flex items-center justify-center text-primary-foreground font-bold text-sm">
                        {student.name.charAt(0)}
                      </div>
                      <div>
                        <p className="font-medium text-sm">{student.name}</p>
                        <p className="text-xs text-muted-foreground font-mono">{student.rollNo}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-muted-foreground">{student.course}</p>
                      <p className={`text-sm font-medium ${
                        parseInt(student.attendance) >= 85 ? "text-success" : "text-warning"
                      }`}>
                        {student.attendance}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default TeacherDashboard;
