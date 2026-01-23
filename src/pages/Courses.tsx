import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "react-router-dom";
import Navbar from "@/components/landing/Navbar";
import Footer from "@/components/landing/Footer";
import SEOHead from "@/components/SEOHead";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BookOpen, Clock, IndianRupee } from "lucide-react";
import { PublicAIAssistant, PublicAIAssistantRef } from "@/components/public/PublicAIAssistant";

interface Course {
  id: string;
  title: string;
  description: string | null;
  duration_months: number;
  price: number;
  offer_price: number | null;
  teacher: { full_name: string } | null;
}

const Courses = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const { data, error } = await supabase
          .from("courses")
          .select("id, title, description, duration_months, price, offer_price, teacher:profiles!courses_teacher_id_fkey(full_name)")
          .eq("is_active", true)
          .order("created_at", { ascending: false });
        
        if (error) {
          console.error("Error fetching courses:", error);
        } else {
          setCourses(data || []);
        }
      } catch (err) {
        console.error("Fetch error:", err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchCourses();
  }, []);

  // Generate dynamic JSON-LD for courses
  const coursesJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": "Computer Training Courses at NCTC",
    "description": "Professional computer courses offered by National Computer Training Centre",
    "url": "https://nctc.lovable.app/courses",
    "numberOfItems": courses.length,
    "itemListElement": courses.map((course, index) => ({
      "@type": "ListItem",
      "position": index + 1,
      "item": {
        "@type": "Course",
        "@id": `https://nctc.lovable.app/courses#${course.id}`,
        "name": course.title,
        "description": course.description || "Professional computer training course",
        "provider": {
          "@type": "Organization",
          "name": "NCTC - National Computer Training Centre",
          "url": "https://nctc.lovable.app"
        },
        "offers": {
          "@type": "Offer",
          "price": course.offer_price ?? course.price,
          "priceCurrency": "INR",
          "availability": "https://schema.org/InStock"
        },
        "timeRequired": `P${course.duration_months}M`,
        "educationalCredentialAwarded": "Certificate"
      }
    }))
  };

  const aiAssistantRef = useRef<PublicAIAssistantRef>(null);

  const handleOpenChat = () => {
    aiAssistantRef.current?.openChat();
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SEOHead
        title="Computer Courses - NCTC | DCA, ADCA, Tally, Web Design & More"
        description="Explore professional computer courses at NCTC. DCA, ADCA, Tally Prime, Web Design, Full Stack Development with certification. Affordable fees, expert trainers."
        keywords="computer courses, DCA course, ADCA course, Tally course, web design course, full stack development, computer training, IT courses near me, NCTC courses"
        canonicalPath="/courses"
        jsonLd={coursesJsonLd}
      />
      <Navbar onOpenChat={handleOpenChat} />
      
      <main className="flex-1 container mx-auto px-4 py-12">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold mb-4">Our Courses</h1>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            Explore our comprehensive range of computer training courses designed to help you succeed in the digital world.
          </p>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
          </div>
        ) : courses.length === 0 ? (
          <div className="text-center py-12">
            <BookOpen className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-xl font-semibold mb-2">No Courses Available</h3>
            <p className="text-muted-foreground">Check back soon for new courses!</p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => (
              <Card key={course.id} className="flex flex-col hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-xl line-clamp-2">{course.title}</CardTitle>
                    {course.offer_price === 0 ? (
                      <Badge className="shrink-0 bg-emerald-500 hover:bg-emerald-600 text-white">FREE</Badge>
                    ) : course.offer_price && course.offer_price < course.price ? (
                      <Badge variant="destructive" className="shrink-0">
                        {Math.round(((course.price - course.offer_price) / course.price) * 100)}% OFF
                      </Badge>
                    ) : null}
                  </div>
                </CardHeader>
                <CardContent className="flex-1">
                  <p className="text-muted-foreground line-clamp-3 mb-4">
                    {course.description || "Learn essential skills with this comprehensive course."}
                  </p>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Clock className="w-4 h-4" />
                      <span>{course.duration_months} {course.duration_months === 1 ? "Month" : "Months"}</span>
                    </div>
                    {course.teacher?.full_name && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <BookOpen className="w-4 h-4" />
                        <span>By {course.teacher.full_name}</span>
                      </div>
                    )}
                  </div>
                </CardContent>
                <CardFooter className="flex items-center justify-between border-t pt-4">
                  <div className="flex flex-col">
                    {course.offer_price === 0 ? (
                      <>
                        <span className="text-sm line-through text-muted-foreground">₹{course.price.toLocaleString()}</span>
                        <span className="font-bold text-xl text-emerald-500">FREE</span>
                      </>
                    ) : course.offer_price && course.offer_price < course.price ? (
                      <>
                        <span className="text-sm line-through text-muted-foreground">₹{course.price.toLocaleString()}</span>
                        <div className="flex items-center gap-1 text-primary font-bold text-xl">
                          <IndianRupee className="w-5 h-5" />
                          <span>{course.offer_price.toLocaleString()}</span>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center gap-1 font-bold text-xl">
                        <IndianRupee className="w-5 h-5" />
                        <span>{course.price.toLocaleString()}</span>
                      </div>
                    )}
                  </div>
                  <Button asChild>
                    <Link to={`/register?course=${course.id}`}>Enroll Now</Link>
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </main>

      <Footer />
      <PublicAIAssistant ref={aiAssistantRef} />
    </div>
  );
};

export default Courses;
