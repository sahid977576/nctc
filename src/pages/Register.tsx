import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { GraduationCap, Eye, EyeOff, ArrowRight, User, Mail, Phone, Lock, BookOpen, Users, CheckCircle2, Upload, FileText } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import ReCaptcha from "@/components/auth/ReCaptcha";
import SEOHead from "@/components/SEOHead";

interface Course {
  id: string;
  title: string;
  slug: string;
  price: number;
  offer_price: number | null;
}

const Register = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    course: "",
    password: "",
    confirmPassword: "",
    referralCode: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [recaptchaToken, setRecaptchaToken] = useState<string | null>(null);
  const [referralValid, setReferralValid] = useState<boolean | null>(null);
  const [referrerName, setReferrerName] = useState("");
  const [documents, setDocuments] = useState<Record<string, File | null>>({
    aadhaar_card: null,
    madhyamik_admit: null,
    madhyamik_marksheet: null,
    passport_photo: null,
  });
  const { toast } = useToast();

  // Get URL params
  const courseParam = searchParams.get("course");
  const refParam = searchParams.get("ref");
  const nameParam = searchParams.get("name");

  // Auto-fill name from URL
  useEffect(() => {
    if (nameParam) {
      setFormData((prev) => ({ ...prev, fullName: nameParam }));
    }
  }, [nameParam]);

  useEffect(() => {
    const fetchCourses = async () => {
      const { data } = await supabase.from("courses").select("id, title, slug, price, offer_price").eq("is_active", true);
      if (data) {
        setCourses(data);
        // Auto-select course from URL param (supports slug, title match, and UUID)
        if (courseParam) {
          const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(courseParam);
          const matched = data.find((c) => 
            isUUID 
              ? c.id === courseParam
              : c.slug?.toLowerCase() === courseParam.toLowerCase() ||
                c.title.toUpperCase() === courseParam.toUpperCase() ||
                c.title.toUpperCase().includes(courseParam.toUpperCase())
          );
          if (matched) {
            setFormData((prev) => ({ ...prev, course: matched.id }));
          }
        }
      }
    };
    fetchCourses();
  }, [courseParam]);

  // Auto-fill referral code from URL
  useEffect(() => {
    if (refParam) {
      setFormData((prev) => ({ ...prev, referralCode: refParam }));
      validateReferralCode(refParam);
    }
  }, [refParam]);

  const validateReferralCode = async (code: string) => {
    if (!code || code.length < 4) {
      setReferralValid(null);
      setReferrerName("");
      return;
    }
    const { data } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("referral_code", code.toUpperCase())
      .maybeSingle();
    if (data) {
      setReferralValid(true);
      setReferrerName(data.full_name);
    } else {
      setReferralValid(false);
      setReferrerName("");
    }
  };

  const selectedCourse = courses.find((c) => c.id === formData.course);

  const getEffectivePrice = (course: Course) => {
    return course.offer_price !== null ? course.offer_price : course.price;
  };

  const getDiscountPercentage = (course: Course) => {
    if (course.offer_price === null || course.offer_price >= course.price) return null;
    return Math.round(((course.price - course.offer_price) / course.price) * 100);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (formData.password !== formData.confirmPassword) {
      toast({ title: "Password Mismatch", description: "Passwords do not match.", variant: "destructive" });
      return;
    }
    if (!formData.course) {
      toast({ title: "Course Required", description: "Please select a course.", variant: "destructive" });
      return;
    }
    if (!recaptchaToken) {
      toast({ title: "Verification Required", description: "Please complete the reCAPTCHA.", variant: "destructive" });
      return;
    }
    if (formData.referralCode && referralValid === false) {
      toast({ title: "Invalid Referral Code", description: "The referral code is invalid.", variant: "destructive" });
      return;
    }

    // Check required documents
    const requiredDocs = ["aadhaar_card", "madhyamik_admit", "madhyamik_marksheet", "passport_photo"];
    const missingDocs = requiredDocs.filter(d => !documents[d]);
    if (missingDocs.length > 0) {
      toast({ title: "Documents Required", description: "Please upload all required documents.", variant: "destructive" });
      return;
    }

    setIsLoading(true);

    try {
      const response = await supabase.functions.invoke("register-student", {
        body: {
          email: formData.email,
          password: formData.password,
          fullName: formData.fullName,
          phone: formData.phone,
          courseId: formData.course,
          referralCode: formData.referralCode || null,
        },
      });

      if (response.error) throw new Error(response.error.message);
      const data = response.data;
      if (data.error) throw new Error(data.error);

      // Upload documents after successful registration
      // Sign in first to get auth token for storage upload
      const { error: loginErr } = await supabase.auth.signInWithPassword({
        email: formData.email,
        password: formData.password,
      });

      if (!loginErr) {
        const userId = (await supabase.auth.getUser()).data.user?.id;
        if (userId && data.profileId) {
          for (const [docType, file] of Object.entries(documents)) {
            if (file) {
              const ext = file.name.split('.').pop();
              const path = `${userId}/${docType}.${ext}`;
              const { error: uploadError } = await supabase.storage.from("student-documents").upload(path, file, { upsert: true });
              if (!uploadError) {
                const { data: urlData } = supabase.storage.from("student-documents").getPublicUrl(path);
                await supabase.from("student_documents").insert({
                  profile_id: data.profileId,
                  document_type: docType,
                  file_url: urlData.publicUrl,
                  file_name: file.name,
                  status: "pending",
                });
              }
            }
          }
        }
      }

      if (data.isFreeEnrollment) {
        toast({
          title: "Registration Successful! 🎉",
          description: `Your Roll Number is ${data.rollNumber}. Your enrollment is now active!`,
        });
        setTimeout(() => navigate("/login"), 3000);
      } else {
        if (!loginErr) {
          toast({
            title: "Registration Successful! 🎉",
            description: `Your Roll Number is ${data.rollNumber}. Redirecting to complete payment...`,
          });
          setTimeout(() => navigate("/student/courses"), 1500);
        } else {
          toast({
            title: "Registration Successful! 🎉",
            description: `Your Roll Number is ${data.rollNumber}. Please login and complete payment.`,
          });
          setTimeout(() => navigate("/login"), 3000);
        }
      }
    } catch (error: any) {
      toast({
        title: "Registration Failed",
        description: error.message || "Something went wrong.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (field === "referralCode") {
      validateReferralCode(value);
    }
  };

  return (
    <>
      <SEOHead
        title="NCTC : REGISTER | Enroll for Computer Courses"
        description="Register at NCTC for DCA, ADCA, Tally, Web Design & Full Stack courses. Affordable fees, 98% placement rate, ISO certified. Start your IT career today!"
        keywords="NCTC registration, student enrollment, computer course registration, DCA admission, ADCA enrollment"
        canonicalPath="/register"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          "name": "NCTC Student Registration",
          "description": "Register for professional computer courses at NCTC.",
          "url": "https://nctc.in.net/register",
        }}
      />
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-student-bg via-background to-student-primary/5 p-4 py-12">
        <div className="absolute top-1/4 -right-1/4 w-[500px] h-[500px] rounded-full bg-gradient-to-br from-student-primary/10 to-student-accent/10 blur-3xl" />
        <div className="absolute bottom-1/4 -left-1/4 w-[400px] h-[400px] rounded-full bg-gradient-to-br from-primary/10 to-student-primary/5 blur-3xl" />

        <div className="w-full max-w-lg relative z-10">
          <div className="text-center mb-8">
            <Link to="/" className="inline-flex items-center gap-3 group">
              <div className="w-14 h-14 rounded-2xl bg-gradient-student flex items-center justify-center shadow-lg group-hover:shadow-glow transition-shadow duration-300">
                <GraduationCap className="w-8 h-8 text-primary-foreground" />
              </div>
              <div className="text-left">
                <span className="font-display font-bold text-2xl text-foreground">NCTC</span>
                <p className="text-xs text-muted-foreground">National Computer Training Centre</p>
              </div>
            </Link>
          </div>

          <Card className="border-border/50 shadow-xl">
            <CardHeader className="text-center pb-2">
              <CardTitle className="font-display text-2xl">Student Registration</CardTitle>
              <CardDescription>Create your account and start your learning journey</CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="fullName">Full Name</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                    <Input id="fullName" type="text" placeholder="Enter your full name" value={formData.fullName} onChange={(e) => handleChange("fullName", e.target.value)} className="pl-10 h-12" required />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">Email Address</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                      <Input id="email" type="email" placeholder="your@email.com" value={formData.email} onChange={(e) => handleChange("email", e.target.value)} className="pl-10 h-12" required />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone Number</Label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                      <Input id="phone" type="tel" placeholder="+91 98765 43210" value={formData.phone} onChange={(e) => handleChange("phone", e.target.value)} className="pl-10 h-12" required />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="course">Select Course</Label>
                  <div className="relative">
                    <BookOpen className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground z-10" />
                    <Select value={formData.course} onValueChange={(value) => handleChange("course", value)}>
                      <SelectTrigger className="pl-10 h-12">
                        <SelectValue placeholder="Choose a course" />
                      </SelectTrigger>
                      <SelectContent>
                        {courses.map((course) => {
                          const effectivePrice = getEffectivePrice(course);
                          const discount = getDiscountPercentage(course);
                          return (
                            <SelectItem key={course.id} value={course.id}>
                              <div className="flex items-center gap-2">
                                <span>{course.title}</span>
                                {discount ? (
                                  <>
                                    <span className="text-muted-foreground line-through text-sm">₹{course.price.toLocaleString()}</span>
                                    <span className="text-green-600 font-semibold">{effectivePrice === 0 ? "FREE" : `₹${effectivePrice.toLocaleString()}`}</span>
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
                  {selectedCourse && (
                    <div className="text-sm">
                      {getDiscountPercentage(selectedCourse) ? (
                        <div className="flex items-center gap-2">
                          <span className="text-muted-foreground line-through">₹{selectedCourse.price.toLocaleString()}</span>
                          <span className="text-student-primary font-semibold">{getEffectivePrice(selectedCourse) === 0 ? "FREE" : `₹${getEffectivePrice(selectedCourse).toLocaleString()}`}</span>
                          <span className="bg-green-500/10 text-green-600 text-xs px-2 py-0.5 rounded-full">{getDiscountPercentage(selectedCourse)}% OFF</span>
                        </div>
                      ) : (
                        <p className="text-student-primary font-medium">Course Fee: ₹{selectedCourse.price.toLocaleString()}</p>
                      )}
                    </div>
                  )}
                </div>

                {/* Referral Code */}
                <div className="space-y-2">
                  <Label htmlFor="referralCode">Referral Code <span className="text-muted-foreground text-xs">(Optional)</span></Label>
                  <div className="relative">
                    <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                    <Input
                      id="referralCode"
                      type="text"
                      placeholder="e.g. NCTC-ABC123"
                      value={formData.referralCode}
                      onChange={(e) => handleChange("referralCode", e.target.value.toUpperCase())}
                      className={`pl-10 h-12 ${referralValid === true ? "border-green-500" : referralValid === false ? "border-red-500" : ""}`}
                    />
                    {referralValid === true && (
                      <CheckCircle2 className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-green-500" />
                    )}
                  </div>
                  {referralValid === true && referrerName && (
                    <p className="text-xs text-green-600 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Referred by: <strong>{referrerName}</strong>
                    </p>
                  )}
                  {referralValid === false && formData.referralCode.length >= 4 && (
                    <p className="text-xs text-red-500">Invalid referral code</p>
                  )}
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                      <Input id="password" type={showPassword ? "text" : "password"} placeholder="Create password" value={formData.password} onChange={(e) => handleChange("password", e.target.value)} className="pl-10 pr-10 h-12" required minLength={6} />
                      <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors">
                        {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirmPassword">Confirm Password</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                      <Input id="confirmPassword" type={showPassword ? "text" : "password"} placeholder="Confirm password" value={formData.confirmPassword} onChange={(e) => handleChange("confirmPassword", e.target.value)} className="pl-10 h-12" required minLength={6} />
                    </div>
                  </div>
                </div>

                {/* Required Documents Upload */}
                <div className="space-y-3 border rounded-xl p-4 bg-muted/30">
                  <Label className="flex items-center gap-2 text-base font-semibold">
                    <FileText className="w-5 h-5" /> Required Documents *
                  </Label>
                  <p className="text-xs text-muted-foreground">Upload clear scanned copies or photos (JPG, PNG, PDF — max 5MB each)</p>
                  {[
                    { key: "aadhaar_card", label: "Aadhaar Card" },
                    { key: "madhyamik_admit", label: "Madhyamik Admit Card" },
                    { key: "madhyamik_marksheet", label: "Madhyamik Marksheet" },
                    { key: "passport_photo", label: "Passport Size Photo" },
                  ].map(doc => (
                    <div key={doc.key} className="flex items-center gap-3">
                      <div className="flex-1">
                        <Label htmlFor={`doc-${doc.key}`} className="text-sm cursor-pointer">
                          {doc.label}
                          {documents[doc.key] && (
                            <span className="ml-2 text-xs text-green-600">✓ {documents[doc.key]!.name}</span>
                          )}
                        </Label>
                      </div>
                      <label htmlFor={`doc-${doc.key}`} className="cursor-pointer">
                        <div className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg border bg-background hover:bg-accent transition-colors">
                          <Upload className="w-3 h-3" />
                          {documents[doc.key] ? "Change" : "Upload"}
                        </div>
                        <input
                          id={`doc-${doc.key}`}
                          type="file"
                          className="hidden"
                          accept=".jpg,.jpeg,.png,.pdf"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              if (file.size > 5 * 1024 * 1024) {
                                toast({ title: "File too large", description: "Max 5MB per document", variant: "destructive" });
                                return;
                              }
                              setDocuments(prev => ({ ...prev, [doc.key]: file }));
                            }
                          }}
                        />
                      </label>
                    </div>
                  ))}
                </div>

                <div className="flex justify-center">
                  <ReCaptcha onVerify={setRecaptchaToken} />
                </div>

                <div className="pt-2">
                  <Button type="submit" variant="student" size="lg" className="w-full" disabled={isLoading}>
                    {isLoading ? <div className="w-5 h-5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" /> : (<>Create Account <ArrowRight className="w-5 h-5" /></>)}
                  </Button>
                </div>

                <p className="text-xs text-center text-muted-foreground">
                  By registering, you agree to our <a href="/term" className="text-primary hover:underline">Terms of Service</a> and <a href="/privecy" className="text-primary hover:underline">Privacy Policy</a>
                </p>
              </form>
            </CardContent>
            <CardFooter className="flex flex-col gap-4 pt-4">
              <div className="relative w-full">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-border" /></div>
                <div className="relative flex justify-center text-xs uppercase"><span className="bg-card px-2 text-muted-foreground">Already have an account?</span></div>
              </div>
              <Button variant="outline" className="w-full" asChild>
                <Link to="/login">Sign In Instead <ArrowRight className="w-4 h-4" /></Link>
              </Button>
            </CardFooter>
          </Card>

          <div className="mt-6 p-4 rounded-xl bg-student-primary/10 border border-student-primary/20">
            <p className="text-sm text-center">
              <span className="font-medium">📋 Note:</span> After registration, you'll receive a unique <span className="font-mono font-semibold">Roll Number</span> (e.g., NCTC-2025-001) which will be your permanent login ID.
            </p>
          </div>

          <p className="text-center text-sm text-muted-foreground mt-6">
            <Link to="/" className="hover:text-primary transition-colors">← Back to Home</Link>
          </p>
        </div>
      </div>
    </>
  );
};

export default Register;
