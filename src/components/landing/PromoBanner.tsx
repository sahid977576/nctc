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
  animation_duration_ms: number;
  rotation_interval_ms: number;
  image_url: string | null;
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

  // Fetch custom banners only (no auto-generated course banners)
  const { data: banners = [] } = useQuery({
    queryKey: ["public-banners"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("banners")
        .select("id, title, subtitle, link_url, link_text, bg_color, animation_type, animation_duration_ms, rotation_interval_ms, image_url")
        .eq("is_active", true)
        .order("display_order", { ascending: true });
      if (error) throw error;
      return data as Banner[];
    },
  });

  // Wait for UI to fully load before showing banner
  useEffect(() => {
    if (banners.length > 0) {
      const timer = setTimeout(() => setIsReady(true), 1500);
      return () => clearTimeout(timer);
    }
  }, [banners.length]);

  // Get current banner's rotation interval
  const currentBanner = banners[currentIndex];
  const rotationInterval = currentBanner?.rotation_interval_ms || 4000;
  const animationDuration = currentBanner?.animation_duration_ms || 1000;

  // Auto-rotate banners based on admin settings
  useEffect(() => {
    if (banners.length <= 1 || isPaused || !isReady) return;

    const interval = setInterval(() => {
      handleNext();
    }, rotationInterval);

    return () => clearInterval(interval);
  }, [banners.length, currentIndex, isPaused, isReady, rotationInterval]);

  const handleNext = () => {
    if (isAnimating || banners.length === 0) return;
    setIsAnimating(true);
    setAnimationKey((k) => k + 1);
    setCurrentIndex((prev) => (prev + 1) % banners.length);
    setTimeout(() => setIsAnimating(false), animationDuration);
  };

  const handlePrev = () => {
    if (isAnimating || banners.length === 0) return;
    setIsAnimating(true);
    setAnimationKey((k) => k + 1);
    setCurrentIndex((prev) => (prev - 1 + banners.length) % banners.length);
    setTimeout(() => setIsAnimating(false), animationDuration);
  };

  if (banners.length === 0 || isDismissed || !isReady) return null;

  const banner = banners[currentIndex];
  const bgClass = BG_CLASSES[banner.bg_color] || BG_CLASSES.primary;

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

  const animClass = getAnimationClass(banner.animation_type);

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
          {banners.length > 1 && (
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
            style={{
              animationDuration: `${animationDuration}ms`,
            }}
          >
            {/* Banner Image/Logo */}
            {banner.image_url && (
              <img 
                src={banner.image_url} 
                alt="" 
                className="h-8 w-auto object-contain flex-shrink-0"
              />
            )}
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
          </div>

          {/* Navigation Right + Close */}
          <div className="flex items-center gap-2">
            {banners.length > 1 && (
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
                  {banners.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        if (!isAnimating) {
                          setIsAnimating(true);
                          setAnimationKey((k) => k + 1);
                          setCurrentIndex(i);
                          setTimeout(() => setIsAnimating(false), animationDuration);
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

      {/* Animation styles */}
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
        .animate-banner-slide { animation: banner-slide ease-out; }
        .animate-banner-fade { animation: banner-fade ease-out; }
        .animate-banner-zoom { animation: banner-zoom ease-out; }
        .animate-banner-bounce { animation: banner-bounce ease-out; }
        .animate-banner-flip { animation: banner-flip ease-out; }
        .animate-banner-rotate { animation: banner-rotate ease-out; }
      `}</style>
    </div>
  );
};

export default PromoBanner;
