import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sparkles, ArrowRight, Clock, Percent } from "lucide-react";

interface DiscountedCourse {
  id: string;
  title: string;
  price: number;
  offer_price: number;
  duration_months: number;
  discount: number;
}

const PromoBanner = () => {
  const [courses, setCourses] = useState<DiscountedCourse[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    const fetchDiscountedCourses = async () => {
      const { data } = await supabase
        .from("courses")
        .select("id, title, price, offer_price, duration_months")
        .eq("is_active", true)
        .not("offer_price", "is", null)
        .order("created_at", { ascending: false });

      if (data && data.length > 0) {
        const discounted = data
          .filter((c) => c.offer_price !== null && Number(c.offer_price) < Number(c.price))
          .map((c) => ({
            id: c.id,
            title: c.title,
            price: Number(c.price),
            offer_price: Number(c.offer_price),
            duration_months: c.duration_months,
            discount: Math.round(((Number(c.price) - Number(c.offer_price)) / Number(c.price)) * 100),
          }));
        setCourses(discounted);
      }
    };

    fetchDiscountedCourses();
  }, []);

  useEffect(() => {
    if (courses.length > 1) {
      const interval = setInterval(() => {
        setCurrentIndex((prev) => (prev + 1) % courses.length);
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [courses.length]);

  if (courses.length === 0) {
    return null;
  }

  const currentCourse = courses[currentIndex];
  const isFree = currentCourse.offer_price === 0;

  return (
    <div className="sticky top-16 z-40 bg-gradient-to-r from-accent via-primary to-accent bg-[length:200%_100%] animate-[shimmer_3s_ease-in-out_infinite] text-primary-foreground py-3 overflow-hidden shadow-lg">
      <div className="container mx-auto px-4">
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-6 text-center sm:text-left">
          {/* Promo Icon */}
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 animate-pulse" />
            <span className="font-semibold text-sm uppercase tracking-wide">
              Limited Offer
            </span>
          </div>

          {/* Course Info */}
          <div className="flex items-center gap-3 flex-wrap justify-center">
            <span className="font-bold text-lg">{currentCourse.title}</span>
            
            <div className="flex items-center gap-2">
              {isFree ? (
                <>
                  <Badge variant="secondary" className="bg-white/20 text-primary-foreground border-0">
                    <span className="line-through opacity-70">₹{currentCourse.price}</span>
                  </Badge>
                  <Badge className="bg-success text-success-foreground font-bold animate-pulse">
                    FREE!
                  </Badge>
                </>
              ) : (
                <>
                  <Badge variant="secondary" className="bg-white/20 text-primary-foreground border-0">
                    <span className="line-through opacity-70">₹{currentCourse.price}</span>
                  </Badge>
                  <Badge className="bg-success text-success-foreground font-bold">
                    ₹{currentCourse.offer_price}
                  </Badge>
                  <Badge variant="outline" className="border-white/50 text-primary-foreground flex items-center gap-1">
                    <Percent className="h-3 w-3" />
                    {currentCourse.discount}% OFF
                  </Badge>
                </>
              )}
            </div>

            <div className="flex items-center gap-1 text-sm opacity-90">
              <Clock className="h-4 w-4" />
              <span>{currentCourse.duration_months} months</span>
            </div>
          </div>

          {/* CTA */}
          <Link to="/register">
            <Button 
              size="sm" 
              variant="secondary"
              className="bg-white text-primary hover:bg-white/90 font-semibold gap-1"
            >
              Enroll Now
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>

          {/* Course dots indicator */}
          {courses.length > 1 && (
            <div className="flex gap-1.5 sm:absolute sm:right-4">
              {courses.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrentIndex(i)}
                  className={`w-2 h-2 rounded-full transition-all ${
                    i === currentIndex ? "bg-white w-4" : "bg-white/40"
                  }`}
                  aria-label={`View course ${i + 1}`}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Shimmer animation */}
      <style>{`
        @keyframes shimmer {
          0%, 100% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
        }
      `}</style>
    </div>
  );
};

export default PromoBanner;
