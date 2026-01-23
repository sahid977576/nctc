import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Sparkles, ArrowRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";

interface Banner {
  id: string;
  title: string;
  subtitle: string | null;
  link_url: string | null;
  link_text: string | null;
  bg_color: string;
  animation_type: string;
}

interface DiscountedCourse {
  id: string;
  title: string;
  price: number;
  offer_price: number;
  duration_months: number;
  discount: number;
}

const BG_CLASSES: Record<string, string> = {
  primary: "bg-gradient-to-r from-primary via-primary/90 to-primary",
  accent: "bg-gradient-to-r from-accent via-accent/90 to-accent",
  success: "bg-gradient-to-r from-success via-success/90 to-success",
  destructive: "bg-gradient-to-r from-destructive via-destructive/90 to-destructive",
  "gradient-hero": "bg-gradient-to-r from-primary via-accent to-primary",
  "gradient-admin": "bg-gradient-to-r from-muted via-secondary to-muted",
};

const PromoBanner = () => {
  const navigate = useNavigate();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [animationKey, setAnimationKey] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isReady, setIsReady] = useState(false);

  // Fetch custom banners
  const { data: customBanners = [] } = useQuery({
    queryKey: ["public-banners"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("banners")
        .select("*")
        .eq("is_active", true)
        .order("display_order", { ascending: true });
      if (error) throw error;
      return data as Banner[];
    },
  });

  // Fetch discounted courses
  const { data: discountedCourses = [] } = useQuery({
    queryKey: ["discounted-courses-banner"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("courses")
        .select("id, title, price, offer_price, duration_months")
        .eq("is_active", true)
        .not("offer_price", "is", null)
        .order("created_at", { ascending: false });

      if (error) throw error;

      return (data || [])
        .filter((c) => c.offer_price !== null && Number(c.offer_price) < Number(c.price))
        .map((c) => ({
          id: c.id,
          title: c.title,
          price: Number(c.price),
          offer_price: Number(c.offer_price),
          duration_months: c.duration_months,
          discount: Math.round(((Number(c.price) - Number(c.offer_price)) / Number(c.price)) * 100),
        })) as DiscountedCourse[];
    },
  });

  // Combine all banners
  const allBanners = [
    ...customBanners.map((b) => ({ type: "custom" as const, data: b })),
    ...discountedCourses.map((c) => ({ type: "course" as const, data: c })),
  ];

  // Wait for UI to fully load before showing banner
  useEffect(() => {
    if (allBanners.length > 0) {
      const timer = setTimeout(() => setIsReady(true), 1500);
      return () => clearTimeout(timer);
    }
  }, [allBanners.length]);

  // Auto-rotate banners every 30 seconds (very slow, pauses on hover)
  useEffect(() => {
    if (allBanners.length <= 1 || isPaused || !isReady) return;

    const interval = setInterval(() => {
      handleNext();
    }, 30000);

    return () => clearInterval(interval);
  }, [allBanners.length, currentIndex, isPaused, isReady]);

  const handleNext = () => {
    if (isAnimating || allBanners.length === 0) return;
    setIsAnimating(true);
    setAnimationKey((k) => k + 1);
    setCurrentIndex((prev) => (prev + 1) % allBanners.length);
    setTimeout(() => setIsAnimating(false), 600);
  };

  const handlePrev = () => {
    if (isAnimating || allBanners.length === 0) return;
    setIsAnimating(true);
    setAnimationKey((k) => k + 1);
    setCurrentIndex((prev) => (prev - 1 + allBanners.length) % allBanners.length);
    setTimeout(() => setIsAnimating(false), 600);
  };

  if (allBanners.length === 0 || isDismissed || !isReady) return null;

  const currentBanner = allBanners[currentIndex];
  const isCustomBanner = currentBanner.type === "custom";
  const banner = currentBanner.data as Banner;
  const course = currentBanner.data as DiscountedCourse;

  const bgClass = isCustomBanner ? BG_CLASSES[banner.bg_color] || BG_CLASSES.primary : BG_CLASSES.accent;

  const getAnimationClass = (type: string) => {
    switch (type) {
      case "slide": return "animate-banner-slide";
      case "fade": return "animate-banner-fade";
      case "zoom": return "animate-banner-zoom";
      case "bounce": return "animate-banner-bounce";
      case "flip": return "animate-banner-flip";
      case "rotate": return "animate-banner-rotate";
      default: return "animate-banner-slide";
    }
  };

  const animClass = isCustomBanner ? getAnimationClass(banner.animation_type) : "animate-banner-slide";

  return (
    <div 
      className={cn(
        "sticky top-16 z-40 text-primary-foreground py-3 overflow-hidden shadow-lg transition-all duration-500",
        bgClass,
        "bg-[length:200%_100%] animate-[shimmer_5s_ease-in-out_infinite]"
      )}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Animated background particles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(8)].map((_, i) => (
          <div
            key={i}
            className="absolute w-2 h-2 bg-white/20 rounded-full animate-float"
            style={{
              left: `${10 + i * 12}%`,
              top: `${20 + (i % 3) * 30}%`,
              animationDelay: `${i * 0.3}s`,
              animationDuration: `${3 + (i % 2)}s`,
            }}
          />
        ))}
      </div>

      <div className="container mx-auto px-4 relative">
        <div className="flex items-center justify-between gap-4">
          {/* Navigation Left */}
          {allBanners.length > 1 && (
            <button
              onClick={handlePrev}
              className="flex-shrink-0 p-1.5 rounded-full bg-white/20 hover:bg-white/30 transition-colors"
              disabled={isAnimating}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}

          {/* Banner Content */}
          <div
            key={animationKey}
            className={cn(
              "flex-1 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-6 text-center sm:text-left",
              animClass
            )}
          >
            {isCustomBanner ? (
              <>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 animate-pulse" />
                  <span className="font-bold text-lg">{banner.title}</span>
                </div>
                {banner.subtitle && (
                  <span className="text-sm opacity-90">{banner.subtitle}</span>
                )}
                {banner.link_url && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate(banner.link_url!)}
                    className="group"
                  >
                    {banner.link_text || "Learn More"}
                    <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                  </Button>
                )}
              </>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <span className="bg-white text-accent font-bold text-sm px-2 py-0.5 rounded animate-pulse">
                    {course.offer_price === 0 ? "FREE" : `${course.discount}% OFF`}
                  </span>
                  <span className="font-bold">{course.title}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm opacity-90">
                    {course.duration_months} Months
                  </span>
                  {course.offer_price === 0 ? (
                    <span className="font-bold">FREE</span>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="line-through text-sm opacity-70">₹{course.price}</span>
                      <span className="font-bold text-lg">₹{course.offer_price}</span>
                    </div>
                  )}
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate("/courses")}
                  className="group"
                >
                  Enroll Now
                  <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                </Button>
              </>
            )}
          </div>

          {/* Navigation Right + Close */}
          <div className="flex items-center gap-2">
            {allBanners.length > 1 && (
              <>
                <button
                  onClick={handleNext}
                  className="p-1.5 rounded-full bg-white/20 hover:bg-white/30 transition-colors"
                  disabled={isAnimating}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                {/* Dots indicator */}
                <div className="hidden sm:flex items-center gap-1.5 ml-2">
                  {allBanners.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        if (!isAnimating) {
                          setIsAnimating(true);
                          setAnimationKey((k) => k + 1);
                          setCurrentIndex(i);
                          setTimeout(() => setIsAnimating(false), 600);
                        }
                      }}
                      className={cn(
                        "w-2 h-2 rounded-full transition-all",
                        i === currentIndex ? "bg-white scale-125" : "bg-white/40 hover:bg-white/60"
                      )}
                    />
                  ))}
                </div>
              </>
            )}
            <button
              onClick={() => setIsDismissed(true)}
              className="ml-2 p-1.5 rounded-full bg-white/20 hover:bg-white/30 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Animation styles - very slow, gentle transitions */}
      <style>{`
        @keyframes banner-slide {
          0% { opacity: 0; transform: translateX(15px); }
          100% { opacity: 1; transform: translateX(0); }
        }
        @keyframes banner-fade {
          0% { opacity: 0; }
          100% { opacity: 1; }
        }
        @keyframes banner-zoom {
          0% { opacity: 0; transform: scale(0.97); }
          100% { opacity: 1; transform: scale(1); }
        }
        @keyframes banner-bounce {
          0% { opacity: 0; transform: scale(0.9); }
          70% { transform: scale(1.01); }
          100% { opacity: 1; transform: scale(1); }
        }
        @keyframes banner-flip {
          0% { opacity: 0; transform: perspective(400px) rotateY(15deg); }
          100% { opacity: 1; transform: perspective(400px) rotateY(0); }
        }
        @keyframes banner-rotate {
          0% { opacity: 0; transform: rotate(-2deg) scale(0.98); }
          100% { opacity: 1; transform: rotate(0) scale(1); }
        }
        .animate-banner-slide { animation: banner-slide 10s cubic-bezier(0.16, 1, 0.3, 1); }
        .animate-banner-fade { animation: banner-fade 10s cubic-bezier(0.16, 1, 0.3, 1); }
        .animate-banner-zoom { animation: banner-zoom 10s cubic-bezier(0.16, 1, 0.3, 1); }
        .animate-banner-bounce { animation: banner-bounce 10s cubic-bezier(0.16, 1, 0.3, 1); }
        .animate-banner-flip { animation: banner-flip 10s cubic-bezier(0.16, 1, 0.3, 1); }
        .animate-banner-rotate { animation: banner-rotate 10s cubic-bezier(0.16, 1, 0.3, 1); }
      `}</style>
    </div>
  );
};

export default PromoBanner;
