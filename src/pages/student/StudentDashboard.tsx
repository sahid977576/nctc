import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  BookOpen, 
  Clock, 
  CheckCircle2, 
  CreditCard,
  Play,
  Trophy,
  IndianRupee
} from "lucide-react";
import { useState } from "react";

const availableCourses = [
  { id: "fullstack", name: "Full Stack Development", price: 45000, duration: "12 months" },
  { id: "dca", name: "DCA", price: 15000, duration: "6 months" },
  { id: "adca", name: "ADCA", price: 25000, duration: "12 months" },
  { id: "webdesign", name: "Web Design", price: 28000, duration: "8 months" },
];

const StudentDashboard = () => {
  const [selectedCourse, setSelectedCourse] = useState("");
  const isEnrolled = false; // This will come from database

  const selectedCourseData = availableCourses.find(c => c.id === selectedCourse);

  return (
    <DashboardLayout 
      role="student" 
      userName="Rahul Kumar" 
      userSubtitle="NCTC-2025-042"
    >
      <div className="space-y-6">
        {/* Welcome Header */}
        <div className="p-6 rounded-2xl bg-gradient-student text-primary-foreground">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold">Welcome back, Rahul! 👋</h1>
              <p className="text-primary-foreground/80 mt-1">
                Roll No: <span className="font-mono font-semibold">NCTC-2025-042</span>
              </p>
            </div>
            <Badge className="bg-white/20 text-primary-foreground hover:bg-white/30 w-fit">
              <CheckCircle2 className="w-4 h-4 mr-1" />
              Account Verified
            </Badge>
          </div>
        </div>

        {isEnrolled ? (
          // Enrolled Student View
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Course Progress Card */}
            <Card className="lg:col-span-2 border-border/50">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="font-display text-xl">Full Stack Development</CardTitle>
                    <CardDescription>Your current course progress</CardDescription>
                  </div>
                  <Badge variant="secondary" className="bg-success/10 text-success">
                    Active
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Progress Bar */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Overall Progress</span>
                    <span className="font-semibold">68%</span>
                  </div>
                  <div className="h-3 rounded-full bg-secondary overflow-hidden">
                    <div className="h-full w-[68%] rounded-full bg-gradient-student transition-all duration-500" />
                  </div>
                </div>

                {/* Stats */}
                <div className="grid sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-xl bg-muted/50">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-student-primary/10 flex items-center justify-center">
                        <BookOpen className="w-5 h-5 text-student-primary" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold font-display">12</p>
                        <p className="text-xs text-muted-foreground">Modules Done</p>
                      </div>
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-muted/50">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-warning/10 flex items-center justify-center">
                        <Clock className="w-5 h-5 text-warning" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold font-display">156</p>
                        <p className="text-xs text-muted-foreground">Hours Learned</p>
                      </div>
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-muted/50">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center">
                        <Trophy className="w-5 h-5 text-success" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold font-display">85%</p>
                        <p className="text-xs text-muted-foreground">Avg. Score</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Continue Learning Button */}
                <Button variant="student" size="lg" className="w-full">
                  <Play className="w-5 h-5 mr-2" />
                  Continue Learning
                </Button>
              </CardContent>
            </Card>

            {/* Payment Status */}
            <Card className="border-border/50">
              <CardHeader>
                <CardTitle className="font-display">Payment Status</CardTitle>
                <CardDescription>Your fee details</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 rounded-xl bg-success/10 border border-success/20">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-6 h-6 text-success" />
                    <div>
                      <p className="font-medium text-success">Payment Verified</p>
                      <p className="text-sm text-muted-foreground">Full fee paid</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Course Fee</span>
                    <span className="font-medium">₹45,000</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Paid</span>
                    <span className="font-medium text-success">₹45,000</span>
                  </div>
                  <div className="border-t border-border pt-3 flex justify-between">
                    <span className="font-medium">Due Amount</span>
                    <span className="font-bold text-lg">₹0</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        ) : (
          // Not Enrolled View - Course Selection
          <Card className="border-border/50 max-w-2xl">
            <CardHeader>
              <CardTitle className="font-display text-xl">Enroll in a Course</CardTitle>
              <CardDescription>
                Select a course and complete payment to start learning
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Course Selector */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Select Course</label>
                <Select value={selectedCourse} onValueChange={setSelectedCourse}>
                  <SelectTrigger className="h-12">
                    <SelectValue placeholder="Choose a course to enroll" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableCourses.map(course => (
                      <SelectItem key={course.id} value={course.id}>
                        <div className="flex items-center justify-between w-full">
                          <span>{course.name}</span>
                          <span className="text-muted-foreground ml-4">
                            ₹{course.price.toLocaleString()}
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Selected Course Details */}
              {selectedCourseData && (
                <div className="p-6 rounded-xl bg-gradient-to-r from-student-primary/10 to-student-accent/10 border border-student-primary/20">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="font-display font-bold text-lg">{selectedCourseData.name}</h3>
                      <p className="text-sm text-muted-foreground">Duration: {selectedCourseData.duration}</p>
                    </div>
                    <div className="w-12 h-12 rounded-xl bg-gradient-student flex items-center justify-center">
                      <BookOpen className="w-6 h-6 text-primary-foreground" />
                    </div>
                  </div>

                  <div className="space-y-3 mb-6">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Course Fee</span>
                      <span className="font-medium">₹{selectedCourseData.price.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Registration</span>
                      <span className="text-success font-medium">FREE</span>
                    </div>
                    <div className="border-t border-border pt-3 flex justify-between">
                      <span className="font-medium">Total Payable</span>
                      <span className="font-display font-bold text-xl text-student-primary">
                        ₹{selectedCourseData.price.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <Button variant="success" size="lg" className="w-full">
                    <CreditCard className="w-5 h-5 mr-2" />
                    Pay & Enroll via Razorpay
                  </Button>

                  <p className="text-xs text-center text-muted-foreground mt-4">
                    <IndianRupee className="w-3 h-3 inline" /> Secure payment powered by Razorpay
                  </p>
                </div>
              )}

              {!selectedCourse && (
                <div className="text-center py-8 text-muted-foreground">
                  <BookOpen className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>Select a course above to see pricing details</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
};

export default StudentDashboard;
