import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, ArrowRight, BookOpen, IndianRupee } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface Course {
  id: string;
  title: string;
  description: string | null;
  duration_months: number;
  price: number;
  offer_price: number | null;
}

const CoursesSection = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const { data, error } = await supabase
          .from("courses")
          .select("id, title, description, duration_months, price, offer_price")
          .eq("is_active", true)
          .order("created_at", { ascending: false })
          .limit(6);
        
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

  const getDiscountPercentage = (price: number, offerPrice: number) => {
    return Math.round(((price - offerPrice) / price) * 100);
  };

  return (
    <section className="py-24 bg-gradient-to-b from-background to-secondary/30">
      <div className="container mx-auto px-4">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-16 animate-fade-in">
          <Badge variant="secondary" className="mb-4">
            Our Courses
          </Badge>
          <h2 className="font-display text-3xl sm:text-4xl font-bold mb-4">
            Industry-Ready{" "}
            <span className="text-gradient-hero">Training Programs</span>
          </h2>
          <p className="text-muted-foreground text-lg">
            Choose from our comprehensive range of courses designed to prepare you 
            for real-world challenges and high-paying careers.
          </p>
        </div>

        {/* Course Grid */}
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
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.map((course, index) => {
              const hasDiscount = course.offer_price !== null && course.offer_price < course.price;
              const isFree = course.offer_price === 0;
              
              return (
                <Card 
                  key={course.id} 
                  className="group relative overflow-hidden border-border/50 hover:border-primary/30 transition-all duration-300 hover:shadow-lg hover:-translate-y-1"
                  style={{ animationDelay: `${index * 100}ms` }}
                >
                  <CardHeader className="pb-4">
                    <div className="flex items-start justify-between mb-4">
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center shadow-md group-hover:scale-110 transition-transform duration-300">
                        <BookOpen className="w-7 h-7 text-primary-foreground" />
                      </div>
                      {isFree ? (
                        <Badge className="text-xs bg-emerald-500 hover:bg-emerald-600 text-white">
                          FREE
                        </Badge>
                      ) : hasDiscount ? (
                        <Badge variant="destructive" className="text-xs">
                          {getDiscountPercentage(course.price, course.offer_price!)}% OFF
                        </Badge>
                      ) : null}
                    </div>
                    <h3 className="font-display font-bold text-xl group-hover:text-primary transition-colors line-clamp-2">
                      {course.title}
                    </h3>
                  </CardHeader>
                  <CardContent className="pb-4">
                    <p className="text-muted-foreground text-sm leading-relaxed line-clamp-3">
                      {course.description || "Learn essential skills with this comprehensive course."}
                    </p>
                    <div className="flex items-center gap-4 mt-4 text-sm">
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <Clock className="w-4 h-4" />
                        {course.duration_months} {course.duration_months === 1 ? "Month" : "Months"}
                      </div>
                    </div>
                  </CardContent>
                  <CardFooter className="pt-4 border-t border-border/50 flex items-center justify-between">
                    <div>
                      <p className="text-xs text-muted-foreground">Course Fee</p>
                      {isFree ? (
                        <div className="flex items-center gap-2">
                          <span className="text-sm line-through text-muted-foreground">₹{course.price.toLocaleString()}</span>
                          <span className="font-display font-bold text-xl text-emerald-500">FREE</span>
                        </div>
                      ) : hasDiscount ? (
                        <div className="flex flex-col">
                          <span className="text-sm line-through text-muted-foreground">₹{course.price.toLocaleString()}</span>
                          <div className="flex items-center gap-1 text-primary font-bold text-xl">
                            <IndianRupee className="w-5 h-5" />
                            <span>{course.offer_price!.toLocaleString()}</span>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 font-display font-bold text-xl">
                          <IndianRupee className="w-5 h-5" />
                          <span>{course.price.toLocaleString()}</span>
                        </div>
                      )}
                    </div>
                    <Button size="sm" variant="outline" className="group-hover:bg-primary group-hover:text-primary-foreground transition-colors" asChild>
                      <Link to={`/register?course=${course.id}`}>
                        Enroll Now
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}

        {/* View All CTA */}
        <div className="text-center mt-12">
          <Button variant="heroOutline" size="lg" asChild>
            <Link to="/courses">
              View All Courses
              <ArrowRight className="w-5 h-5" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
};

export default CoursesSection;
