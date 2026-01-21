import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { BookOpen, Clock, CheckCircle, PlayCircle, Award, Calendar, Loader2, CreditCard, Percent, MessageCircle } from "lucide-react";

declare global {
  interface Window {
    Razorpay: any;
  }
}

interface Enrollment {
  id: string;
  status: string;
  enrollment_date: string;
  course: {
    id: string;
    title: string;
    description: string;
    duration_months: number;
    price: number;
    offer_price: number | null;
  };
}

interface Course {
  id: string;
  title: string;
  description: string;
  duration_months: number;
  price: number;
  offer_price: number | null;
}

const StudentCourses = () => {
  const { profile, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [availableCourses, setAvailableCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [enrollingCourseId, setEnrollingCourseId] = useState<string | null>(null);
  const [razorpayLoaded, setRazorpayLoaded] = useState(false);

  useEffect(() => {
    // Load Razorpay script
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => setRazorpayLoaded(true);
    document.body.appendChild(script);

    return () => {
      document.body.removeChild(script);
    };
  }, []);

  useEffect(() => {
    if (profile?.id) {
      fetchData();
    }
  }, [profile?.id]);

  const fetchData = async () => {
    try {
      // Fetch enrollments with course details - use explicit FK to avoid ambiguity
      const { data: enrollmentData } = await supabase
        .from("enrollments")
        .select(`
          id,
          status,
          enrollment_date,
          course:courses!enrollments_course_id_fkey (id, title, description, duration_months, price, offer_price)
        `)
        .eq("student_id", profile!.id);

      if (enrollmentData) {
        setEnrollments(enrollmentData as unknown as Enrollment[]);
      }

      // Fetch available courses
      const { data: coursesData } = await supabase
        .from("courses")
        .select("*")
        .eq("is_active", true);

      if (coursesData) {
        setAvailableCourses(coursesData);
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

  const getDiscountPercentage = (price: number, offerPrice: number | null) => {
    if (offerPrice === null || offerPrice >= price) return null;
    return Math.round(((price - offerPrice) / price) * 100);
  };

  const handleEnroll = async (course: Course) => {
    if (!profile?.id) return;
    
    const effectivePrice = getEffectivePrice(course);
    
    setEnrollingCourseId(course.id);
    
    try {
      const enrollmentDate = new Date().toISOString();
      
      // Create enrollment with pending status
      const { data: enrollment, error: enrollmentError } = await supabase
        .from("enrollments")
        .insert({
          student_id: profile.id,
          course_id: course.id,
          status: effectivePrice === 0 ? "active" : "pending_payment",
          enrollment_date: enrollmentDate,
        })
        .select()
        .single();

      if (enrollmentError) throw enrollmentError;

      // If course is free, activate immediately
      if (effectivePrice === 0) {
        // Send confirmation email
        await supabase.functions.invoke('send-enrollment-email', {
          body: {
            studentName: profile.full_name,
            studentEmail: profile.email,
            courseName: course.title,
            enrollmentDate,
          },
        });

        // Send admin notification
        await supabase.functions.invoke('send-admin-notification', {
          body: {
            type: "enrollment",
            studentName: profile.full_name,
            studentEmail: profile.email,
            rollNumber: profile.roll_number,
            courseName: course.title,
            amount: 0,
          },
        });

        toast({
          title: "Enrollment successful!",
          description: `You have been enrolled in ${course.title} for FREE!`,
        });

        fetchData();
        return;
      }

      // Create payment record
      const { error: paymentError } = await supabase
        .from("payments")
        .insert({
          enrollment_id: enrollment.id,
          amount: effectivePrice,
          status: "pending",
        });

      if (paymentError) throw paymentError;

      // Create Razorpay order
      const { data: orderData, error: orderError } = await supabase.functions.invoke('create-razorpay-order', {
        body: {
          amount: effectivePrice,
          enrollmentId: enrollment.id,
        },
      });

      if (orderError) throw orderError;

      if (!razorpayLoaded) {
        throw new Error("Payment gateway is loading. Please try again.");
      }

      // Open Razorpay checkout
      const options = {
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "NCTC",
        description: `Enrollment for ${course.title}`,
        order_id: orderData.orderId,
        handler: async (response: any) => {
          try {
            // Verify payment
            const { data: verifyData, error: verifyError } = await supabase.functions.invoke('verify-razorpay-payment', {
              body: {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                enrollment_id: enrollment.id,
              },
            });

            if (verifyError) throw verifyError;

            toast({
              title: "Payment successful!",
              description: `You have been enrolled in ${course.title}. A confirmation email has been sent.`,
            });

            fetchData();
          } catch (error: any) {
            console.error("Payment verification failed:", error);
            toast({
              title: "Payment verification failed",
              description: error.message,
              variant: "destructive",
            });
          }
        },
        prefill: {
          name: profile.full_name,
          email: profile.email,
          contact: profile.phone || "",
        },
        theme: {
          color: "#1e3a5f",
        },
        modal: {
          ondismiss: () => {
            setEnrollingCourseId(null);
            toast({
              title: "Payment cancelled",
              description: "You can complete the payment later from your pending enrollments.",
              variant: "destructive",
            });
          },
        },
      };

      const razorpay = new window.Razorpay(options);
      razorpay.open();
    } catch (error: any) {
      console.error("Error enrolling:", error);
      toast({
        title: "Enrollment failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setEnrollingCourseId(null);
    }
  };

  const getProgressPercentage = (enrollmentDate: string, durationMonths: number) => {
    const start = new Date(enrollmentDate);
    const now = new Date();
    const totalDays = durationMonths * 30;
    const daysPassed = Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    return Math.min(Math.round((daysPassed / totalDays) * 100), 100);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge className="bg-green-500/10 text-green-600 border-green-500/20">Active</Badge>;
      case "completed":
        return <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/20">Completed</Badge>;
      case "pending_payment":
        return <Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20">Pending Payment</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  if (authLoading || isLoading) {
    return (
      <DashboardLayout role="student" userName={profile?.full_name || "Student"}>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </DashboardLayout>
    );
  }

  const activeCourses = enrollments.filter(e => e.status === "active");
  const completedCourses = enrollments.filter(e => e.status === "completed");
  const pendingCourses = enrollments.filter(e => e.status === "pending_payment");

  return (
    <DashboardLayout role="student" userName={profile?.full_name || "Student"} userSubtitle={profile?.roll_number || ""}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-display font-bold">My Courses</h1>
          <p className="text-muted-foreground">Manage and track your enrolled courses</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 border-blue-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-blue-500/20 flex items-center justify-center">
                  <BookOpen className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{enrollments.length}</p>
                  <p className="text-sm text-muted-foreground">Total Enrolled</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-500/10 to-green-600/5 border-green-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-green-500/20 flex items-center justify-center">
                  <PlayCircle className="w-6 h-6 text-green-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{activeCourses.length}</p>
                  <p className="text-sm text-muted-foreground">In Progress</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-purple-500/10 to-purple-600/5 border-purple-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-purple-500/20 flex items-center justify-center">
                  <CheckCircle className="w-6 h-6 text-purple-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{completedCourses.length}</p>
                  <p className="text-sm text-muted-foreground">Completed</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-orange-500/10 to-orange-600/5 border-orange-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-orange-500/20 flex items-center justify-center">
                  <Award className="w-6 h-6 text-orange-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{completedCourses.length}</p>
                  <p className="text-sm text-muted-foreground">Certificates</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Pending Payments Alert */}
        {pendingCourses.length > 0 && (
          <Card className="border-yellow-500/50 bg-yellow-500/5">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <CreditCard className="w-8 h-8 text-yellow-600" />
                <div className="flex-1">
                  <h3 className="font-semibold">Pending Payments</h3>
                  <p className="text-sm text-muted-foreground">
                    You have {pendingCourses.length} course(s) with pending payment. Complete payment to start learning.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Courses Tabs */}
        <Tabs defaultValue="enrolled" className="space-y-4">
          <TabsList className="grid w-full grid-cols-3 lg:w-auto lg:inline-grid">
            <TabsTrigger value="enrolled">Enrolled Courses</TabsTrigger>
            <TabsTrigger value="completed">Completed</TabsTrigger>
            <TabsTrigger value="available">Browse Courses</TabsTrigger>
          </TabsList>

          <TabsContent value="enrolled" className="space-y-4">
            {activeCourses.length === 0 && pendingCourses.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center">
                  <BookOpen className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="font-semibold mb-2">No Active Courses</h3>
                  <p className="text-muted-foreground mb-4">You don't have any active courses yet.</p>
                  <Button>Browse Courses</Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4">
                {[...activeCourses, ...pendingCourses].map((enrollment) => (
                  <Card key={enrollment.id} className="overflow-hidden">
                    <CardContent className="p-6">
                      <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                        <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center shrink-0">
                          <BookOpen className="w-8 h-8 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-4 mb-2">
                            <div>
                              <h3 className="font-semibold text-lg">{enrollment.course.title}</h3>
                              <p className="text-sm text-muted-foreground line-clamp-1">{enrollment.course.description}</p>
                            </div>
                            {getStatusBadge(enrollment.status)}
                          </div>
                          <div className="flex items-center gap-4 text-sm text-muted-foreground mb-3">
                            <span className="flex items-center gap-1">
                              <Clock className="w-4 h-4" />
                              {enrollment.course.duration_months} months
                            </span>
                            <span className="flex items-center gap-1">
                              <Calendar className="w-4 h-4" />
                              Started: {new Date(enrollment.enrollment_date).toLocaleDateString()}
                            </span>
                          </div>
                          {enrollment.status === "active" && (
                            <div className="space-y-1">
                              <div className="flex justify-between text-sm">
                                <span>Progress</span>
                                <span>{getProgressPercentage(enrollment.enrollment_date, enrollment.course.duration_months)}%</span>
                              </div>
                              <Progress value={getProgressPercentage(enrollment.enrollment_date, enrollment.course.duration_months)} className="h-2" />
                            </div>
                          )}
                        </div>
                        <div className="flex gap-2 lg:flex-col">
                          {enrollment.status === "active" ? (
                            <>
                              <Button size="sm" className="flex-1" asChild>
                                <Link to={`/student/courses/${enrollment.course.id}/lessons`}>
                                  <PlayCircle className="w-4 h-4 mr-2" />
                                  Continue Learning
                                </Link>
                              </Button>
                              <Button size="sm" variant="outline" className="flex-1" asChild>
                                <Link to={`/student/courses/${enrollment.course.id}`}>
                                  <MessageCircle className="w-4 h-4 mr-2" />
                                  Chat & Details
                                </Link>
                              </Button>
                            </>
                          ) : (
                            <Button 
                              size="sm" 
                              className="flex-1"
                              onClick={() => handleEnroll(enrollment.course as Course)}
                              disabled={enrollingCourseId === enrollment.course.id}
                            >
                              {enrollingCourseId === enrollment.course.id ? (
                                <>
                                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                  Processing...
                                </>
                              ) : (
                                <>
                                  <CreditCard className="w-4 h-4 mr-2" />
                                  Complete Payment
                                </>
                              )}
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="completed" className="space-y-4">
            {completedCourses.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center">
                  <CheckCircle className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="font-semibold mb-2">No Completed Courses</h3>
                  <p className="text-muted-foreground">Complete your enrolled courses to see them here.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4">
                {completedCourses.map((enrollment) => (
                  <Card key={enrollment.id}>
                    <CardContent className="p-6">
                      <div className="flex items-center gap-4">
                        <div className="w-16 h-16 rounded-xl bg-green-500/20 flex items-center justify-center">
                          <CheckCircle className="w-8 h-8 text-green-600" />
                        </div>
                        <div className="flex-1">
                          <h3 className="font-semibold">{enrollment.course.title}</h3>
                          <p className="text-sm text-muted-foreground">{enrollment.course.description}</p>
                        </div>
                        <Button variant="outline">
                          <Award className="w-4 h-4 mr-2" />
                          View Certificate
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="available" className="space-y-4">
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {availableCourses.map((course) => {
                const isEnrolled = enrollments.some(e => e.course.id === course.id);
                const discount = getDiscountPercentage(course.price, course.offer_price);
                const effectivePrice = getEffectivePrice(course);
                
                return (
                  <Card key={course.id} className="overflow-hidden hover:shadow-lg transition-shadow relative">
                    {discount && (
                      <Badge className="absolute top-2 right-2 z-10 bg-green-500 text-white">
                        <Percent className="w-3 h-3 mr-1" />
                        {discount}% OFF
                      </Badge>
                    )}
                    <div className="h-32 bg-gradient-to-br from-primary/20 via-primary/10 to-transparent flex items-center justify-center">
                      <BookOpen className="w-12 h-12 text-primary/60" />
                    </div>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg">{course.title}</CardTitle>
                      <CardDescription className="line-clamp-2">{course.description}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center justify-between text-sm text-muted-foreground mb-4">
                        <span className="flex items-center gap-1">
                          <Clock className="w-4 h-4" />
                          {course.duration_months} months
                        </span>
                        <div className="text-right">
                          {course.offer_price !== null && course.offer_price < course.price ? (
                            <>
                              <span className="text-muted-foreground line-through text-xs">₹{course.price.toLocaleString()}</span>
                              <span className="font-bold text-foreground ml-2">
                                {effectivePrice === 0 ? "FREE" : `₹${effectivePrice.toLocaleString()}`}
                              </span>
                            </>
                          ) : (
                            <span className="font-bold text-foreground">₹{course.price.toLocaleString()}</span>
                          )}
                        </div>
                      </div>
                      <Button 
                        className="w-full" 
                        disabled={isEnrolled || enrollingCourseId === course.id}
                        onClick={() => handleEnroll(course)}
                      >
                        {enrollingCourseId === course.id ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Processing...
                          </>
                        ) : isEnrolled ? (
                          "Already Enrolled"
                        ) : effectivePrice === 0 ? (
                          "Enroll for FREE"
                        ) : (
                          <>
                            <CreditCard className="w-4 h-4 mr-2" />
                            Pay & Enroll
                          </>
                        )}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default StudentCourses;
