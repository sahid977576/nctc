import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/landing/Navbar";
import Footer from "@/components/landing/Footer";
import SEOHead from "@/components/SEOHead";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { GraduationCap, Users, Award, Target, Monitor, MapPin, Calendar, Quote } from "lucide-react";
import directorImage from "@/assets/director-sahid-aktar.jpg";
import { PublicAIAssistant, PublicAIAssistantRef } from "@/components/public/PublicAIAssistant";

interface Teacher {
  id: string;
  full_name: string;
  avatar_url: string | null;
  bio: string | null;
  teacher_message: string | null;
  date_of_birth: string | null;
}

const About = () => {
  const aiAssistantRef = useRef<PublicAIAssistantRef>(null);
  const [instituteAddress, setInstituteAddress] = useState("");
  const [signatureUrl, setSignatureUrl] = useState<string | null>(null);
  const [teachers, setTeachers] = useState<Teacher[]>([]);

  const handleOpenChat = () => {
    aiAssistantRef.current?.openChat();
  };

  useEffect(() => {
    const fetchData = async () => {
      // Fetch institute address
      const { data: addressData } = await supabase
        .from("payment_settings")
        .select("setting_value")
        .eq("setting_key", "institute_address")
        .maybeSingle();
      if (addressData?.setting_value) {
        setInstituteAddress(addressData.setting_value);
      }

      // Fetch signature from default certificate template
      const { data: templateData } = await supabase
        .from("certificate_templates")
        .select("signature_image_url")
        .eq("is_default", true)
        .maybeSingle();
      if (templateData?.signature_image_url) {
        setSignatureUrl(templateData.signature_image_url);
      }

      // Fetch teachers with photos and messages for display
      const { data: roleData } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "teacher");
      
      if (roleData && roleData.length > 0) {
        const teacherUserIds = roleData.map(r => r.user_id);
        const { data: profileData } = await supabase
          .from("profiles")
          .select("id, full_name, avatar_url, bio, teacher_message, date_of_birth")
          .in("user_id", teacherUserIds);
        
        if (profileData) {
          // Only show teachers with photos
          setTeachers(profileData.filter(t => t.avatar_url));
        }
      }
    };
    fetchData();
  }, []);

  // JSON-LD for About page
  const aboutJsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "AboutPage",
      "name": "About NCTC - National Computer Training Centre",
      "description": "Learn about NCTC - National Computer Training Centre, our mission, vision, and dedicated team of educators.",
      "url": "https://nctc.lovable.app/about",
      "mainEntity": {
        "@type": "EducationalOrganization",
        "name": "NCTC - National Computer Training Centre",
        "description": "Professional computer training institute offering DCA, ADCA, Tally, Web Design and Full Stack Development courses",
        "url": "https://nctc.lovable.app",
        "address": {
          "@type": "PostalAddress",
          "streetAddress": instituteAddress,
          "addressCountry": "IN"
        },
        "numberOfEmployees": {
          "@type": "QuantitativeValue",
          "value": 10
        }
      }
    },
    {
      "@context": "https://schema.org",
      "@type": "Person",
      "name": "Sahid Aktar",
      "jobTitle": "Director & Administrator",
      "worksFor": {
        "@type": "EducationalOrganization",
        "name": "NCTC - National Computer Training Centre"
      },
      "birthDate": "2007-09-25",
      "description": "Director and Administrator of National Computer Training Centre"
    }
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SEOHead
        title="About Us - NCTC | National Computer Training Centre"
        description="Learn about NCTC - National Computer Training Centre. 500+ students trained, 10+ expert teachers, and 15+ professional computer courses. Your gateway to IT success."
        keywords="about NCTC, computer training institute, IT training center, computer education, NCTC history, computer courses institute"
        canonicalPath="/about"
        jsonLd={aboutJsonLd}
      />
      <Navbar onOpenChat={handleOpenChat} />
      
      <main className="flex-1">
        {/* Hero Section */}
        <section className="py-16 bg-gradient-to-b from-primary/5 to-background">
          <div className="container mx-auto px-4 text-center">
            <Badge variant="secondary" className="mb-4">About Us</Badge>
            <h1 className="text-4xl md:text-5xl font-bold mb-6">
              National Computer Training Centre
            </h1>
            <p className="text-muted-foreground text-lg max-w-3xl mx-auto">
              Empowering students with industry-ready computer skills since our establishment. 
              We are committed to providing quality education and practical training to help 
              students succeed in the digital world.
            </p>
          </div>
        </section>

        {/* Director Section */}
        <section className="py-16 bg-gradient-to-r from-primary/5 via-background to-primary/5">
          <div className="container mx-auto px-4">
            <div className="text-center mb-10">
              <Badge variant="secondary" className="mb-4">Leadership</Badge>
              <h2 className="text-3xl font-bold">Meet Our Director</h2>
            </div>
            
            <Card className="max-w-4xl mx-auto overflow-hidden border-primary/20 shadow-xl">
              <CardContent className="p-0">
                <div className="grid md:grid-cols-5 gap-0">
                  {/* Director Photo */}
                  <div className="md:col-span-2 relative">
                    <img 
                      src={directorImage} 
                      alt="Sahid Aktar - Director of NCTC"
                      className="w-full h-full object-cover min-h-[350px]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent md:bg-gradient-to-r" />
                  </div>
                  
                  {/* Director Info */}
                  <div className="md:col-span-3 p-8 flex flex-col justify-center">
                    <div className="mb-6">
                      <h3 className="text-2xl font-bold text-foreground mb-1">Sahid Aktar</h3>
                      <p className="text-primary font-semibold text-lg">Director & Administrator</p>
                    </div>
                    
                    <div className="space-y-3 mb-6">
                      <div className="flex items-center gap-3 text-muted-foreground">
                        <Calendar className="w-4 h-4 text-primary" />
                        <span>Date of Birth: 25th September, 2007</span>
                      </div>
                      {instituteAddress && (
                        <div className="flex items-start gap-3 text-muted-foreground">
                          <MapPin className="w-4 h-4 text-primary mt-1" />
                          <span>{instituteAddress}</span>
                        </div>
                      )}
                    </div>
                    
                    {/* Director's Message */}
                    <div className="bg-muted/50 rounded-xl p-5 border border-primary/10">
                      <div className="flex items-start gap-3">
                        <Quote className="w-6 h-6 text-primary/50 rotate-180 flex-shrink-0" />
                        <div>
                          <p className="text-muted-foreground italic leading-relaxed">
                            "Education is the most powerful weapon which you can use to change the world. 
                            At NCTC, we believe in nurturing talent and empowering every student with 
                            the skills they need to succeed in the ever-evolving digital landscape. 
                            Our commitment is to provide quality education that transforms lives."
                          </p>
                          <div className="mt-4 flex items-center gap-4">
                            {signatureUrl && (
                              <img 
                                src={signatureUrl} 
                                alt="Director's Signature" 
                                className="h-10 object-contain"
                              />
                            )}
                            <span className="text-sm font-medium text-foreground">— Sahid Aktar</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Our Teachers Section */}
        {teachers.length > 0 && (
          <section className="py-16 bg-muted/30">
            <div className="container mx-auto px-4">
              <div className="text-center mb-10">
                <Badge variant="secondary" className="mb-4">Our Faculty</Badge>
                <h2 className="text-3xl font-bold">Meet Our Teachers</h2>
                <p className="text-muted-foreground mt-2 max-w-2xl mx-auto">
                  Our dedicated teachers bring expertise and passion to every class
                </p>
              </div>
              
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {teachers.map((teacher) => (
                  <Card key={teacher.id} className="overflow-hidden border-primary/10 hover:shadow-lg transition-shadow">
                    <CardContent className="p-0">
                      <div className="aspect-[4/3] overflow-hidden bg-muted">
                        <img 
                          src={teacher.avatar_url || ""} 
                          alt={teacher.full_name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-5">
                        <h3 className="font-bold text-lg">{teacher.full_name}</h3>
                        <p className="text-primary text-sm font-medium">Teacher, NCTC</p>
                        {teacher.bio && (
                          <p className="text-muted-foreground text-sm mt-2">{teacher.bio}</p>
                        )}
                        {teacher.teacher_message && (
                          <div className="mt-3 p-3 bg-muted/50 rounded-lg border-l-2 border-primary/30">
                            <Quote className="w-4 h-4 text-primary/40 mb-1" />
                            <p className="text-sm italic text-muted-foreground">
                              "{teacher.teacher_message}"
                            </p>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Mission & Vision */}
        <section className="py-16">
          <div className="container mx-auto px-4">
            <div className="grid md:grid-cols-2 gap-8">
              <Card className="border-primary/20">
                <CardContent className="p-8">
                  <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-6">
                    <Target className="w-7 h-7 text-primary" />
                  </div>
                  <h2 className="text-2xl font-bold mb-4">Our Mission</h2>
                  <p className="text-muted-foreground leading-relaxed">
                    To provide accessible, high-quality computer education that equips students 
                    with practical skills and knowledge needed to thrive in today's technology-driven 
                    world. We strive to bridge the gap between academic learning and industry requirements.
                  </p>
                </CardContent>
              </Card>
              
              <Card className="border-primary/20">
                <CardContent className="p-8">
                  <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-6">
                    <GraduationCap className="w-7 h-7 text-primary" />
                  </div>
                  <h2 className="text-2xl font-bold mb-4">Our Vision</h2>
                  <p className="text-muted-foreground leading-relaxed">
                    To become a leading computer training institution recognized for excellence 
                    in education, innovation in teaching methodologies, and producing skilled 
                    professionals who contribute meaningfully to the IT industry.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* Stats */}
        <section className="py-16 bg-secondary/30">
          <div className="container mx-auto px-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
              <div>
                <div className="text-4xl font-bold text-primary mb-2">500+</div>
                <p className="text-muted-foreground">Students Trained</p>
              </div>
              <div>
                <div className="text-4xl font-bold text-primary mb-2">10+</div>
                <p className="text-muted-foreground">Expert Teachers</p>
              </div>
              <div>
                <div className="text-4xl font-bold text-primary mb-2">15+</div>
                <p className="text-muted-foreground">Courses Offered</p>
              </div>
              <div>
                <div className="text-4xl font-bold text-primary mb-2">95%</div>
                <p className="text-muted-foreground">Success Rate</p>
              </div>
            </div>
          </div>
        </section>

        {/* Why Choose Us */}
        <section className="py-16">
          <div className="container mx-auto px-4">
            <div className="text-center mb-12">
              <Badge variant="secondary" className="mb-4">Why Choose Us</Badge>
              <h2 className="text-3xl font-bold">What Makes Us Different</h2>
            </div>
            
            <div className="grid md:grid-cols-3 gap-6">
              <Card>
                <CardContent className="p-6 text-center">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <Monitor className="w-6 h-6 text-primary" />
                  </div>
                  <h3 className="font-semibold text-lg mb-2">Practical Training</h3>
                  <p className="text-muted-foreground text-sm">
                    Hands-on experience with real-world projects and industry-standard tools.
                  </p>
                </CardContent>
              </Card>
              
              <Card>
                <CardContent className="p-6 text-center">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <Users className="w-6 h-6 text-primary" />
                  </div>
                  <h3 className="font-semibold text-lg mb-2">Expert Faculty</h3>
                  <p className="text-muted-foreground text-sm">
                    Learn from experienced professionals with industry expertise.
                  </p>
                </CardContent>
              </Card>
              
              <Card>
                <CardContent className="p-6 text-center">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <Award className="w-6 h-6 text-primary" />
                  </div>
                  <h3 className="font-semibold text-lg mb-2">Certified Courses</h3>
                  <p className="text-muted-foreground text-sm">
                    Receive recognized certificates upon successful course completion.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>
      </main>

      <Footer />
      <PublicAIAssistant ref={aiAssistantRef} />
    </div>
  );
};

export default About;
