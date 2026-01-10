import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  Users, 
  BookOpen, 
  IndianRupee, 
  TrendingUp,
  Plus,
  ArrowUpRight,
  ArrowDownRight
} from "lucide-react";

const stats = [
  {
    title: "Total Students",
    value: "1,248",
    change: "+12%",
    trend: "up",
    icon: Users,
    color: "bg-primary/10 text-primary",
  },
  {
    title: "Active Courses",
    value: "25",
    change: "+3",
    trend: "up",
    icon: BookOpen,
    color: "bg-teacher-primary/10 text-teacher-primary",
  },
  {
    title: "Total Revenue",
    value: "₹24,85,000",
    change: "+8%",
    trend: "up",
    icon: IndianRupee,
    color: "bg-success/10 text-success",
  },
  {
    title: "This Month",
    value: "₹4,25,000",
    change: "-2%",
    trend: "down",
    icon: TrendingUp,
    color: "bg-warning/10 text-warning",
  },
];

const recentStudents = [
  { name: "Rahul Kumar", rollNo: "NCTC-2025-042", course: "Full Stack Dev", status: "Active" },
  { name: "Priya Singh", rollNo: "NCTC-2025-041", course: "DCA", status: "Pending Payment" },
  { name: "Amit Sharma", rollNo: "NCTC-2025-040", course: "Web Design", status: "Active" },
  { name: "Sneha Patel", rollNo: "NCTC-2025-039", course: "ADCA", status: "Active" },
];

const AdminDashboard = () => {
  return (
    <DashboardLayout role="admin" userName="Super Admin" userSubtitle="Sahid293570@">
      <div className="space-y-6">
        {/* Welcome Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold">Welcome back, Admin!</h1>
            <p className="text-muted-foreground">Here's what's happening at NCTC today.</p>
          </div>
          <div className="flex gap-3">
            <Button variant="outline">
              <Plus className="w-4 h-4 mr-2" />
              Add Teacher
            </Button>
            <Button variant="admin">
              <Plus className="w-4 h-4 mr-2" />
              Add Course
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((stat, index) => (
            <Card key={index} className="border-border/50 hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${stat.color}`}>
                    <stat.icon className="w-6 h-6" />
                  </div>
                  <div className={`flex items-center gap-1 text-sm font-medium ${
                    stat.trend === "up" ? "text-success" : "text-destructive"
                  }`}>
                    {stat.change}
                    {stat.trend === "up" ? (
                      <ArrowUpRight className="w-4 h-4" />
                    ) : (
                      <ArrowDownRight className="w-4 h-4" />
                    )}
                  </div>
                </div>
                <p className="text-2xl font-bold font-display">{stat.value}</p>
                <p className="text-sm text-muted-foreground">{stat.title}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Main Content Grid */}
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Recent Students */}
          <Card className="lg:col-span-2 border-border/50">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="font-display">Recent Enrollments</CardTitle>
                <CardDescription>Latest student registrations</CardDescription>
              </div>
              <Button variant="outline" size="sm">
                View All
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {recentStudents.map((student, index) => (
                  <div 
                    key={index} 
                    className="flex items-center justify-between p-4 rounded-xl bg-muted/50 hover:bg-muted transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-gradient-admin flex items-center justify-center text-primary-foreground font-bold">
                        {student.name.charAt(0)}
                      </div>
                      <div>
                        <p className="font-medium">{student.name}</p>
                        <p className="text-sm text-muted-foreground font-mono">{student.rollNo}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium">{student.course}</p>
                      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                        student.status === "Active" 
                          ? "bg-success/10 text-success" 
                          : "bg-warning/10 text-warning"
                      }`}>
                        {student.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card className="border-border/50">
            <CardHeader>
              <CardTitle className="font-display">Quick Actions</CardTitle>
              <CardDescription>Common administrative tasks</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button variant="outline" className="w-full justify-start h-12">
                <Users className="w-5 h-5 mr-3 text-primary" />
                Add New Student
              </Button>
              <Button variant="outline" className="w-full justify-start h-12">
                <BookOpen className="w-5 h-5 mr-3 text-teacher-primary" />
                Create Course
              </Button>
              <Button variant="outline" className="w-full justify-start h-12">
                <IndianRupee className="w-5 h-5 mr-3 text-success" />
                View Payments
              </Button>
              <Button variant="outline" className="w-full justify-start h-12">
                <TrendingUp className="w-5 h-5 mr-3 text-student-primary" />
                Generate Report
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default AdminDashboard;
