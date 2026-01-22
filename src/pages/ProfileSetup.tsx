import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { GraduationCap, User, Phone, Calendar, Users, Loader2, BookOpen, IndianRupee, Tag } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface Course {
  id: string;
  title: string;
  price: number;
  offer_price: number | null;
  duration_months: number;
}

const ProfileSetup = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [isCheckingProfile, setIsCheckingProfile] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoadingCourses, setIsLoadingCourses] = useState(true);
  const { toast } = useToast();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    fullName: "",
    fatherName: "",
    phone: "",
    dateOfBirth: "",
    courseId: "",
  });

  // Fetch available courses
  useEffect(() => {
    const fetchCourses = async () => {
      setIsLoadingCourses(true);
      const { data, error } = await supabase
        .from("courses")
        .select("id, title, price, offer_price, duration_months")
        .eq("is_active", true)
        .order("title");

      if (!error && data) {
        setCourses(data);
      }
      setIsLoadingCourses(false);
    };

    fetchCourses();
  }, []);

  useEffect(() => {
    const checkAuthAndProfile = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        navigate("/login");
        return;
      }

      setUser(session.user);

      // Pre-fill name from Google if available
      if (session.user.user_metadata?.full_name) {
        setFormData(prev => ({
          ...prev,
          fullName: session.user.user_metadata.full_name || "",
        }));
      }

      // Check if profile already exists
      const { data: existingProfile } = await supabase
        .from("profiles")
        .select("id, roll_number")
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (existingProfile?.roll_number) {
        // Profile already complete, redirect to dashboard
        const { data: userRole } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", session.user.id)
          .maybeSingle();

        const role = userRole?.role || "student";
        navigate(role === "admin" ? "/admin" : role === "teacher" ? "/teacher" : "/student");
        return;
      }

      setIsCheckingProfile(false);
    };

    checkAuthAndProfile();
  }, [navigate]);

  // Helper functions for pricing
  const selectedCourse = courses.find(c => c.id === formData.courseId);
  
  const getEffectivePrice = (course: Course) => {
    return course.offer_price !== null ? course.offer_price : course.price;
  };

  const getDiscountPercentage = (course: Course) => {
    if (course.offer_price !== null && course.price > 0) {
      return Math.round(((course.price - course.offer_price) / course.price) * 100);
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.fullName.trim() || !formData.fatherName.trim() || !formData.dateOfBirth || !formData.courseId) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields including course selection.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      // Generate roll number using database function
      const { data: rollNumberData, error: rollError } = await supabase
        .rpc("generate_roll_number");

      if (rollError) {
        throw new Error("Failed to generate roll number");
      }

      const rollNumber = rollNumberData;

      // Check if profile exists (might have been created by trigger)
      const { data: existingProfile } = await supabase
        .from("profiles")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (existingProfile) {
        // Update existing profile
        const { error: updateError } = await supabase
          .from("profiles")
          .update({
            full_name: formData.fullName.trim(),
            father_name: formData.fatherName.trim(),
            phone: formData.phone.trim() || null,
            date_of_birth: formData.dateOfBirth,
            roll_number: rollNumber,
            email: user.email,
          })
          .eq("user_id", user.id);

        if (updateError) throw updateError;
      } else {
        // Create new profile
        const { error: insertError } = await supabase
          .from("profiles")
          .insert({
            user_id: user.id,
            username: user.email?.split("@")[0] || `user_${Date.now()}`,
            full_name: formData.fullName.trim(),
            father_name: formData.fatherName.trim(),
            phone: formData.phone.trim() || null,
            date_of_birth: formData.dateOfBirth,
            roll_number: rollNumber,
            email: user.email,
          });

        if (insertError) throw insertError;
      }

      // Get profile ID for enrollment
      const { data: profileData } = await supabase
        .from("profiles")
        .select("id")
        .eq("user_id", user.id)
        .single();

      if (!profileData) {
        throw new Error("Failed to retrieve profile");
      }

      // Check if role exists, create if not
      const { data: existingRole } = await supabase
        .from("user_roles")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!existingRole) {
        await supabase.from("user_roles").insert({
          user_id: user.id,
          role: "student",
        });
      }

      // Create enrollment
      const course = courses.find(c => c.id === formData.courseId);
      const isFreeEnrollment = course ? getEffectivePrice(course) === 0 : false;
      const enrollmentStatus = isFreeEnrollment ? "active" : "pending_payment";

      const { error: enrollError } = await supabase.from("enrollments").insert({
        student_id: profileData.id,
        course_id: formData.courseId,
        status: enrollmentStatus,
      });

      if (enrollError) {
        console.error("Enrollment error:", enrollError);
      }

      const enrollmentMessage = isFreeEnrollment 
        ? "Your enrollment is now active!"
        : "Please complete payment to activate your course.";

      toast({
        title: "Profile Created! 🎉",
        description: `Your roll number is ${rollNumber}. ${enrollmentMessage}`,
      });

      setTimeout(() => navigate("/student"), 1500);

    } catch (error: any) {
      console.error("Profile setup error:", error);
      toast({
        title: "Setup Failed",
        description: error.message || "Could not create your profile. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (isCheckingProfile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-primary/5">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Checking your profile...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-primary/5 p-4">
      {/* Background Elements */}
      <div className="absolute top-1/4 -right-1/4 w-[500px] h-[500px] rounded-full bg-gradient-to-br from-primary/10 to-student-accent/10 blur-3xl" />
      <div className="absolute bottom-1/4 -left-1/4 w-[400px] h-[400px] rounded-full bg-gradient-to-br from-teacher-primary/10 to-primary/5 blur-3xl" />

      <div className="w-full max-w-lg relative z-10">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-gradient-hero flex items-center justify-center shadow-lg">
              <GraduationCap className="w-8 h-8 text-primary-foreground" />
            </div>
            <div className="text-left">
              <span className="font-display font-bold text-2xl text-foreground">
                NCTC
              </span>
              <p className="text-xs text-muted-foreground">
                National Computer Training Centre
              </p>
            </div>
          </div>
        </div>

        {/* Setup Card */}
        <Card className="border-border/50 shadow-xl">
          <CardHeader className="text-center pb-2">
            <CardTitle className="font-display text-2xl">Complete Your Profile</CardTitle>
            <CardDescription>
              Welcome! Please provide your details to complete registration.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Full Name */}
              <div className="space-y-2">
                <Label htmlFor="fullName">Full Name *</Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                  <Input
                    id="fullName"
                    type="text"
                    placeholder="Enter your full name"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className="pl-10 h-12"
                    required
                  />
                </div>
              </div>

              {/* Father's Name */}
              <div className="space-y-2">
                <Label htmlFor="fatherName">Father's Name *</Label>
                <div className="relative">
                  <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                  <Input
                    id="fatherName"
                    type="text"
                    placeholder="Enter your father's name"
                    value={formData.fatherName}
                    onChange={(e) => setFormData({ ...formData, fatherName: e.target.value })}
                    className="pl-10 h-12"
                    required
                  />
                </div>
              </div>

              {/* Date of Birth */}
              <div className="space-y-2">
                <Label htmlFor="dateOfBirth">Date of Birth *</Label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                  <Input
                    id="dateOfBirth"
                    type="date"
                    value={formData.dateOfBirth}
                    onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                    className="pl-10 h-12"
                    max={new Date().toISOString().split("T")[0]}
                    required
                  />
                </div>
              </div>

              {/* Phone Number */}
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="Enter your phone number (optional)"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="pl-10 h-12"
                  />
                </div>
              </div>

              {/* Course Selection */}
              <div className="space-y-2">
                <Label htmlFor="course">Select Course *</Label>
                <div className="relative">
                  <BookOpen className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground z-10" />
                  <Select
                    value={formData.courseId}
                    onValueChange={(value) => setFormData({ ...formData, courseId: value })}
                    disabled={isLoadingCourses}
                  >
                    <SelectTrigger className="pl-10 h-12">
                      <SelectValue placeholder={isLoadingCourses ? "Loading courses..." : "Choose a course to enroll"} />
                    </SelectTrigger>
                    <SelectContent>
                      {courses.map((course) => (
                        <SelectItem key={course.id} value={course.id}>
                          {course.title} - {getEffectivePrice(course) === 0 ? "FREE" : `₹${getEffectivePrice(course).toLocaleString()}`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Selected Course Details */}
              {selectedCourse && (
                <div className="p-4 rounded-lg bg-primary/5 border border-primary/20 space-y-2">
                  <h4 className="font-medium text-foreground">{selectedCourse.title}</h4>
                  <div className="flex flex-wrap gap-3 text-sm">
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Calendar className="w-4 h-4" />
                      {selectedCourse.duration_months} months
                    </span>
                    {getEffectivePrice(selectedCourse) === 0 ? (
                      <span className="flex items-center gap-1 text-student-accent font-semibold">
                        <Tag className="w-4 h-4" />
                        FREE Course
                      </span>
                    ) : (
                      <>
                        <span className="flex items-center gap-1 text-foreground font-semibold">
                          <IndianRupee className="w-4 h-4" />
                          {getEffectivePrice(selectedCourse).toLocaleString()}
                        </span>
                        {getDiscountPercentage(selectedCourse) && (
                          <>
                            <span className="line-through text-muted-foreground">
                              ₹{selectedCourse.price.toLocaleString()}
                            </span>
                            <span className="text-student-accent font-medium">
                              {getDiscountPercentage(selectedCourse)}% OFF
                            </span>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Email Display */}
              <div className="p-3 rounded-lg bg-muted/50 border border-border/50">
                <p className="text-sm text-muted-foreground">
                  <span className="font-medium">Email:</span> {user?.email}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Your roll number will be auto-generated upon submission.
                </p>
              </div>

              <Button
                type="submit"
                variant="hero"
                size="lg"
                className="w-full"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin mr-2" />
                    Creating Profile...
                  </>
                ) : (
                  "Complete Registration"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ProfileSetup;
