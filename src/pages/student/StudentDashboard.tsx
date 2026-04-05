import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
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
  IndianRupee,
  Loader2,
  Percent,
  Brain,
  Sparkles,
  ArrowRight
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { AICourseRecommendations } from "@/components/ai/AICourseRecommendations";
import { AILearningPath } from "@/components/ai/AILearningPath";
import { MilestoneProgressTracker } from "@/components/student/MilestoneProgressTracker";
import NoticeboardWidget from "@/components/dashboard/NoticeboardWidget";

declare global {
  interface Window {
    Cashfree: any;
  }
}

interface Course {
  id: string;
  title: string;
  price: number;
  offer_price: number | null;
  duration_months: number;
}

interface Enrollment {
  id: string;
  status: string;
  course: Course;
}

const StudentDashboard = () => {
  const { profile, role, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [courses, setCourses] = useState<Course[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [cashfreeLoaded, setCashfreeLoaded] = useState(false);
  const [processingPayment, setProcessingPayment] = useState(false);

  // Load Cashfree script
  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.async = true;
    script.onload = () => setCashfreeLoaded(true);
    document.body.appendChild(script);

    return () => {
      if (document.body.contains(script)) {
        document.body.removeChild(script);
      }
    };
  }, []);

  useEffect(() => {
    if (!authLoading && !profile) {
      navigate("/login");
      return;
    }

    if (profile) {
      fetchData();
    }
  }, [profile, authLoading, navigate]);

  const fetchData = async () => {
    try {
      // Fetch available courses
      const { data: coursesData } = await supabase
        .from("courses")
        .select("id, title, price, offer_price, duration_months")
        .eq("is_active", true);

      if (coursesData) {
        setCourses(coursesData);
      }

      // Fetch student's enrollments - use explicit FK to avoid ambiguity
      if (profile?.id) {
        const { data: enrollmentsData } = await supabase
          .from("enrollments")
          .select(`
            id,
            status,
            course:courses!enrollments_course_id_fkey(id, title, price, offer_price, duration_months)
          `)
          .eq("student_id", profile.id);

        if (enrollmentsData) {
          // Transform the data to match our interface
          const formattedEnrollments = enrollmentsData.map((e: any) => ({
            id: e.id,
            status: e.status,
            course: e.course
          }));
          setEnrollments(formattedEnrollments);
        }
      }
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const getEffectivePrice = (course: Course) => {
    return course.offer_price !== null ? course.offer_price : course.price;
  };

  const getDiscountPercentage = (course: Course) => {
    if (course.offer_price === null || course.offer_price >= course.price) return null;
    return Math.round(((course.price - course.offer_price) / course.price) * 100);
  };

  const handleEnroll = async () => {
    if (!selectedCourse || !profile?.id) return;

    const course = courses.find(c => c.id === selectedCourse);
    if (!course) return;

    const effectivePrice = getEffectivePrice(course);

    try {
      // Check for existing enrollment first
      const { data: existingEnrollment } = await supabase
        .from("enrollments")
        .select("id, status")
        .eq("student_id", profile.id)
        .eq("course_id", selectedCourse)
        .maybeSingle();

      if (existingEnrollment) {
        if (existingEnrollment.status === "active") {
          toast({ title: "Already enrolled", description: "You are already enrolled in this course." });
          return;
        }
        if (existingEnrollment.status === "pending_payment") {
          toast({ title: "Pending Payment", description: "You already have a pending enrollment. Please complete payment." });
          fetchData();
          setSelectedCourse("");
          return;
        }
      }

      // For free courses, enroll directly as active
      if (effectivePrice === 0) {
        const { error } = await supabase.from("enrollments").insert({
          student_id: profile.id,
          course_id: selectedCourse,
          status: "active",
        });

        if (error) throw error;

        toast({
          title: "Enrolled Successfully!",
          description: "You can now start learning.",
        });

        fetchData();
        setSelectedCourse("");
        return;
      }

      // For paid courses, create pending enrollment
      const { error } = await supabase.from("enrollments").insert({
        student_id: profile.id,
        course_id: selectedCourse,
        status: "pending_payment",
      });

      if (error) throw error;

      toast({
        title: "Enrollment Created!",
        description: "Please complete the payment to activate your course.",
      });

      fetchData();
      setSelectedCourse("");
    } catch (error: any) {
      toast({
        title: "Enrollment Failed",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handlePayNow = async (enrollment: Enrollment) => {
    if (!profile?.id || !cashfreeLoaded) {
      toast({
        title: "Payment Not Ready",
        description: "Please wait for payment gateway to load.",
        variant: "destructive",
      });
      return;
    }

    setProcessingPayment(true);
    const effectivePrice = getEffectivePrice(enrollment.course);

    try {
      // Check if there's already a pending payment
      const { data: existingPayment } = await supabase
        .from("payments")
        .select("id")
        .eq("enrollment_id", enrollment.id)
        .eq("status", "pending")
        .maybeSingle();

      if (!existingPayment) {
        const { error: paymentError } = await supabase
          .from("payments")
          .insert({
            enrollment_id: enrollment.id,
            amount: effectivePrice,
            status: "pending",
          });
        if (paymentError) throw paymentError;
      }

      // Create Cashfree order
      const { data: orderData, error: orderError } = await supabase.functions.invoke('create-cashfree-order', {
        body: {
          amount: effectivePrice,
          enrollmentId: enrollment.id,
          customerName: profile.full_name,
          customerEmail: profile.email,
          customerPhone: profile.phone || "9999999999",
        },
      });

      if (orderError) throw orderError;

      const cashfree = window.Cashfree({
        mode: orderData.mode === "production" ? "production" : "sandbox",
      });

      const result = await cashfree.checkout({
        paymentSessionId: orderData.paymentSessionId,
        redirectTarget: "_modal",
      });

      if (result.error) {
        toast({
          title: "Payment cancelled",
          description: "You can complete the payment later.",
          variant: "destructive",
        });
      } else if (result.paymentDetails) {
        // Verify payment
        const { error: verifyError } = await supabase.functions.invoke('verify-cashfree-payment', {
          body: {
            orderId: orderData.orderId,
            enrollmentId: enrollment.id,
          },
        });

        if (verifyError) throw verifyError;

        toast({
          title: "Payment Successful!",
          description: "Your enrollment is now active.",
        });

        fetchData();
      }
    } catch (error: any) {
      console.error("Error processing payment:", error);
      toast({
        title: "Payment failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setProcessingPayment(false);
    }
  };

  const selectedCourseData = courses.find(c => c.id === selectedCourse);
  const activeEnrollment = enrollments.find(e => e.status === "active");
  const pendingEnrollment = enrollments.find(e => e.status === "pending_payment");

  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <DashboardLayout
      role="student" 
      userName={profile?.full_name || "Student"} 
      userSubtitle={profile?.roll_number || ""}
    >
      <div className="space-y-6">
        {/* Welcome Header */}
        <div className="p-6 rounded-2xl bg-gradient-student text-primary-foreground">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold">Welcome back, {profile?.full_name?.split(" ")[0]}! 👋</h1>
              <p className="text-primary-foreground/80 mt-1">
                Roll No: <span className="font-mono font-semibold">{profile?.roll_number}</span>
              </p>
            </div>
            <Badge className="bg-white/20 text-primary-foreground hover:bg-white/30 w-fit">
              <CheckCircle2 className="w-4 h-4 mr-1" />
              Account Verified
            </Badge>
          </div>
        </div>

        {activeEnrollment ? (
          // Enrolled Student View
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Course Progress Card */}
            <Card className="lg:col-span-2 border-border/50">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="font-display text-xl">{activeEnrollment.course.title}</CardTitle>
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
                    <span className="font-semibold">0%</span>
                  </div>
                  <div className="h-3 rounded-full bg-secondary overflow-hidden">
                    <div className="h-full w-0 rounded-full bg-gradient-student transition-all duration-500" />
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
                        <p className="text-2xl font-bold font-display">0</p>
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
                        <p className="text-2xl font-bold font-display">0</p>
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
                        <p className="text-2xl font-bold font-display">-</p>
                        <p className="text-xs text-muted-foreground">Avg. Score</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Continue Learning Button */}
                <Button variant="student" size="lg" className="w-full" onClick={() => navigate(`/student/courses/${activeEnrollment.course.id}/lessons`)}>
                  <Play className="w-5 h-5 mr-2" />
                  Start Learning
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
                    {activeEnrollment.course.offer_price !== null && activeEnrollment.course.offer_price < activeEnrollment.course.price ? (
                      <div>
                        <span className="text-muted-foreground line-through">₹{activeEnrollment.course.price.toLocaleString()}</span>
                        <span className="font-medium ml-2">₹{activeEnrollment.course.offer_price.toLocaleString()}</span>
                      </div>
                    ) : (
                      <span className="font-medium">₹{activeEnrollment.course.price.toLocaleString()}</span>
                    )}
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Paid</span>
                    <span className="font-medium text-success">₹{getEffectivePrice(activeEnrollment.course).toLocaleString()}</span>
                  </div>
                  <div className="border-t border-border pt-3 flex justify-between">
                    <span className="font-medium">Due Amount</span>
                    <span className="font-bold text-lg">₹0</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* AI Study Plan Quick Access Card */}
            <Card className="lg:col-span-3 border-border/50 bg-gradient-to-r from-student-primary/5 via-student-accent/5 to-student-primary/5 overflow-hidden relative">
              <div className="absolute top-0 right-0 w-64 h-64 bg-student-primary/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
              <CardContent className="p-6 relative">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-student-primary to-student-accent flex items-center justify-center shadow-lg">
                      <Brain className="w-7 h-7 text-primary-foreground" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-display font-bold text-lg">AI Personalized Study Plan</h3>
                        <Badge className="bg-student-accent/20 text-student-accent border-student-accent/30">
                          <Sparkles className="w-3 h-3 mr-1" />
                          New
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">
                        Get a customized study schedule based on your performance, exams, and learning pace
                      </p>
                    </div>
                  </div>
                  <Button 
                    variant="student" 
                    onClick={() => navigate('/student/study-plan')}
                    className="shrink-0"
                  >
                    View My Plan
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* AI Learning Path for enrolled students */}
            <div className="lg:col-span-2">
              {profile?.id && <AILearningPath studentId={profile.id} />}
            </div>

            {/* Noticeboard Widget */}
            <div className="lg:col-span-1">
              <NoticeboardWidget variant="student" maxItems={5} />
            </div>

            {/* Milestone Progress Tracker */}
            <div className="lg:col-span-1">
              {profile?.id && <MilestoneProgressTracker studentId={profile.id} />}
            </div>

            {/* AI Course Recommendations for enrolled students */}
            <div className="lg:col-span-2">
              {profile?.id && <AICourseRecommendations studentId={profile.id} />}
            </div>
          </div>
        ) : pendingEnrollment ? (
          // Pending Payment View
          <Card className="border-border/50 max-w-2xl">
            <CardHeader>
              <CardTitle className="font-display text-xl">Complete Your Payment</CardTitle>
              <CardDescription>
                Your enrollment is pending payment
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="p-6 rounded-xl bg-gradient-to-r from-warning/10 to-warning/5 border border-warning/20">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="font-display font-bold text-lg">{pendingEnrollment.course.title}</h3>
                    <p className="text-sm text-muted-foreground">Duration: {pendingEnrollment.course.duration_months} months</p>
                  </div>
                  <Badge className="bg-warning/20 text-warning">Pending Payment</Badge>
                </div>

                <div className="space-y-3 mb-6">
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Course Fee</span>
                    {getDiscountPercentage(pendingEnrollment.course) ? (
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground line-through">₹{pendingEnrollment.course.price.toLocaleString()}</span>
                        <Badge className="bg-green-500/10 text-green-600 border-green-500/20">
                          <Percent className="w-3 h-3 mr-1" />
                          {getDiscountPercentage(pendingEnrollment.course)}% OFF
                        </Badge>
                      </div>
                    ) : (
                      <span className="font-medium">₹{pendingEnrollment.course.price.toLocaleString()}</span>
                    )}
                  </div>
                  <div className="border-t border-border pt-3 flex justify-between">
                    <span className="font-medium">Total Payable</span>
                    <span className="font-display font-bold text-xl text-student-primary">
                      {getEffectivePrice(pendingEnrollment.course) === 0 ? "FREE" : `₹${getEffectivePrice(pendingEnrollment.course).toLocaleString()}`}
                    </span>
                  </div>
                </div>

                <Button 
                  variant="success" 
                  size="lg" 
                  className="w-full"
                  onClick={() => handlePayNow(pendingEnrollment)}
                  disabled={processingPayment}
                >
                  {processingPayment ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <CreditCard className="w-5 h-5 mr-2" />
                      Pay Now via Razorpay
                    </>
                  )}
                </Button>

                <p className="text-xs text-center text-muted-foreground mt-4">
                  <IndianRupee className="w-3 h-3 inline" /> Secure payment powered by Razorpay
                </p>
              </div>
            </CardContent>
          </Card>
        ) : (
          // Not Enrolled View - Course Selection
          <div className="space-y-6">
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
                      {courses.map(course => {
                        const effectivePrice = getEffectivePrice(course);
                        const discount = getDiscountPercentage(course);
                        return (
                          <SelectItem key={course.id} value={course.id}>
                            <div className="flex items-center gap-2">
                              <span>{course.title}</span>
                              {discount ? (
                                <>
                                  <span className="text-muted-foreground line-through text-sm">₹{course.price.toLocaleString()}</span>
                                  <span className="text-success font-semibold">
                                    {effectivePrice === 0 ? "FREE" : `₹${effectivePrice.toLocaleString()}`}
                                  </span>
                                </>
                              ) : (
                                <span className="text-muted-foreground">₹{course.price.toLocaleString()}</span>
                              )}
                            </div>
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>

                {/* Selected Course Details */}
                {selectedCourseData && (
                  <div className="p-6 rounded-xl bg-gradient-to-r from-student-primary/10 to-student-accent/10 border border-student-primary/20">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <h3 className="font-display font-bold text-lg">{selectedCourseData.title}</h3>
                        <p className="text-sm text-muted-foreground">Duration: {selectedCourseData.duration_months} months</p>
                      </div>
                      {getDiscountPercentage(selectedCourseData) && (
                        <Badge className="bg-success text-success-foreground">
                          <Percent className="w-3 h-3 mr-1" />
                          {getDiscountPercentage(selectedCourseData)}% OFF
                        </Badge>
                      )}
                    </div>

                    <div className="space-y-3 mb-6">
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Course Fee</span>
                        {getDiscountPercentage(selectedCourseData) ? (
                          <span className="text-muted-foreground line-through">₹{selectedCourseData.price.toLocaleString()}</span>
                        ) : (
                          <span className="font-medium">₹{selectedCourseData.price.toLocaleString()}</span>
                        )}
                      </div>
                      {getDiscountPercentage(selectedCourseData) && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Discount</span>
                          <span className="text-success font-medium">-₹{(selectedCourseData.price - getEffectivePrice(selectedCourseData)).toLocaleString()}</span>
                        </div>
                      )}
                      <div className="border-t border-border pt-3 flex justify-between">
                        <span className="font-medium">Total Payable</span>
                        <span className="font-display font-bold text-xl text-student-primary">
                          {getEffectivePrice(selectedCourseData) === 0 ? "FREE" : `₹${getEffectivePrice(selectedCourseData).toLocaleString()}`}
                        </span>
                      </div>
                    </div>

                    <Button variant="success" size="lg" className="w-full" onClick={handleEnroll}>
                      <CreditCard className="w-5 h-5 mr-2" />
                      {getEffectivePrice(selectedCourseData) === 0 ? "Enroll for FREE" : "Enroll Now"}
                    </Button>

                    {getEffectivePrice(selectedCourseData) > 0 && (
                      <p className="text-xs text-center text-muted-foreground mt-4">
                        <IndianRupee className="w-3 h-3 inline" /> Secure payment powered by Razorpay
                      </p>
                    )}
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

            {/* AI Course Recommendations for not enrolled students */}
            {profile?.id && <AICourseRecommendations studentId={profile.id} />}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default StudentDashboard;
