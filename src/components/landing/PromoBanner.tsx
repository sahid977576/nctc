import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";

interface Banner {
  id: string;
  image_url: string | null;
  link_url: string | null;
}

const PromoBanner = () => {
  const navigate = useNavigate();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isSliding, setIsSliding] = useState(false);
  const [slideDirection, setSlideDirection] = useState<'left' | 'right'>('left');
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);

  // Minimum swipe distance to trigger navigation (in pixels)
  const minSwipeDistance = 50;

  // Fetch active banners with images
  const { data: banners = [] } = useQuery({
    queryKey: ["public-banners"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("banners")
        .select("id, image_url, link_url")
        .eq("is_active", true)
        .not("image_url", "is", null)
        .order("display_order", { ascending: true });
      if (error) throw error;
      return data as Banner[];
    },
  });

  // Auto-rotate banners every 4 seconds with slide animation
  useEffect(() => {
    if (banners.length <= 1 || isPaused) return;

    const interval = setInterval(() => {
      setSlideDirection('left');
      setIsSliding(true);
      setTimeout(() => {
        setCurrentIndex((prev) => (prev + 1) % banners.length);
        setIsSliding(false);
      }, 800);
    }, 4000);

    return () => clearInterval(interval);
  }, [banners.length, isPaused]);

  const handlePrev = () => {
    if (banners.length === 0 || isSliding) return;
    setSlideDirection('right');
    setIsSliding(true);
    setTimeout(() => {
      setCurrentIndex((prev) => (prev - 1 + banners.length) % banners.length);
      setIsSliding(false);
    }, 800);
  };

  const handleNext = () => {
    if (banners.length === 0 || isSliding) return;
    setSlideDirection('left');
    setIsSliding(true);
    setTimeout(() => {
      setCurrentIndex((prev) => (prev + 1) % banners.length);
      setIsSliding(false);
    }, 800);
  };

  const handleBannerClick = () => {
    const banner = banners[currentIndex];
    if (banner?.link_url) {
      if (banner.link_url.startsWith("http")) {
        window.open(banner.link_url, "_blank");
      } else {
        navigate(banner.link_url);
      }
    }
  };

  // Touch handlers for swipe gestures
  const onTouchStart = (e: React.TouchEvent) => {
    setTouchEnd(null);
    setTouchStart(e.targetTouches[0].clientX);
    setIsPaused(true);
  };

  const onTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const onTouchEnd = () => {
    setIsPaused(false);
    
    if (!touchStart || !touchEnd) return;
    
    const distance = touchStart - touchEnd;
    const isLeftSwipe = distance > minSwipeDistance;
    const isRightSwipe = distance < -minSwipeDistance;
    
    if (isLeftSwipe && !isSliding) {
      // Swiped left - go to next
      handleNext();
    } else if (isRightSwipe && !isSliding) {
      // Swiped right - go to previous
      handlePrev();
    }
  };

  if (banners.length === 0) return null;

  const banner = banners[currentIndex];

  return (
    <div 
      className="w-full bg-background mt-20 overflow-hidden px-4 md:px-8"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      <style>
        {`
          @keyframes slide-out-left {
            0% { transform: translateX(0); opacity: 1; }
            100% { transform: translateX(-100%); opacity: 0; }
          }
          @keyframes slide-in-left {
            0% { transform: translateX(100%); opacity: 0; }
            100% { transform: translateX(0); opacity: 1; }
          }
          @keyframes slide-out-right {
            0% { transform: translateX(0); opacity: 1; }
            100% { transform: translateX(100%); opacity: 0; }
          }
          @keyframes slide-in-right {
            0% { transform: translateX(-100%); opacity: 0; }
            100% { transform: translateX(0); opacity: 1; }
          }
          .banner-slide-left {
            animation: slide-out-left 0.8s ease-in-out forwards;
          }
          .banner-slide-right {
            animation: slide-out-right 0.8s ease-in-out forwards;
          }
          .banner-enter-left {
            animation: slide-in-left 0.8s ease-in-out forwards;
          }
          .banner-enter-right {
            animation: slide-in-right 0.8s ease-in-out forwards;
          }
        `}
      </style>
      <div className="relative rounded-2xl overflow-hidden">
        {/* Banner Image - 2659x1773 aspect ratio (3:2) */}
        <div 
          className={cn(
            "w-full overflow-hidden",
            banner?.link_url && "cursor-pointer"
          )}
          style={{ aspectRatio: '2659 / 1773' }}
          onClick={handleBannerClick}
        >
          <img
            src={banner?.image_url || ""}
            alt="Promotional banner"
            className={cn(
              "w-full h-full object-contain",
              isSliding && slideDirection === 'left' && "banner-slide-left",
              isSliding && slideDirection === 'right' && "banner-slide-right",
              !isSliding && "banner-enter-left"
            )}
          />
        </div>

        {/* Navigation Controls */}
        {banners.length > 1 && (
          <>
            <button
              onClick={(e) => { e.stopPropagation(); handlePrev(); }}
              className="absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors"
              aria-label="Previous banner"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); handleNext(); }}
              className="absolute right-10 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors"
              aria-label="Next banner"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}

        {/* Dots indicator */}
        {banners.length > 1 && (
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
            {banners.map((_, i) => (
              <button
                key={i}
                onClick={(e) => { e.stopPropagation(); setCurrentIndex(i); }}
                className={cn(
                  "w-2 h-2 rounded-full transition-all",
                  i === currentIndex ? "bg-white scale-125" : "bg-white/50 hover:bg-white/70"
                )}
                aria-label={`Go to banner ${i + 1}`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default PromoBanner;
