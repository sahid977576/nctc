import { useEffect, useState, useRef, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Bell, Calendar, Video, AlertTriangle, Info, Megaphone, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";

interface Notice {
  id: string;
  content: string;
  notice_type: string;
  priority: number;
}

const NOTICE_ICONS: Record<string, React.ElementType> = {
  general: Info,
  important: AlertTriangle,
  announcement: Megaphone,
  event: Calendar,
  live_class_scheduled: Video,
  live_class_live: Video,
};

// NoticeItem component for rendering individual notices
const NoticeItem = ({ notice }: { notice: Notice }) => {
  const Icon = NOTICE_ICONS[notice.notice_type] || Info;
  const isLive = notice.notice_type === "live_class_live";
  const isImportant = notice.notice_type === "important";
  const isScheduled = notice.notice_type === "live_class_scheduled";

  return (
    <div
      className={cn(
        "group flex items-start gap-4 p-4 rounded-lg transition-all duration-500",
        "bg-muted/30 hover:bg-muted/50 border border-transparent hover:border-accent/30",
        "transform hover:scale-[1.02] hover:translate-x-2",
        isLive && "bg-destructive/10 border-destructive/30 animate-pulse",
        isImportant && "bg-warning/10 border-warning/30"
      )}
    >
      <div className={cn(
        "flex-shrink-0 p-2 rounded-lg transition-all duration-300",
        "bg-secondary group-hover:bg-accent/20",
        isLive && "bg-destructive/30 animate-bounce",
        isScheduled && "bg-primary/20",
        isImportant && "bg-warning/20"
      )}>
        <Icon className={cn(
          "h-5 w-5",
          isLive ? "text-destructive" : isImportant ? "text-warning" : isScheduled ? "text-primary" : "text-accent"
        )} />
      </div>
      <div className="flex-1 min-w-0">
        <div 
          className={cn(
            "text-foreground/90 text-sm leading-relaxed prose prose-sm max-w-none",
            "transform transition-all duration-500 group-hover:text-foreground",
            isLive && "text-foreground font-medium"
          )}
          dangerouslySetInnerHTML={{ __html: notice.content }}
        />
      </div>
      {isLive && (
        <div className="flex-shrink-0">
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-destructive text-destructive-foreground text-xs font-bold rounded-full animate-pulse">
            <span className="w-2 h-2 bg-destructive-foreground rounded-full animate-ping" />
            LIVE
          </span>
        </div>
      )}
      <ChevronUp className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity transform -translate-y-1 group-hover:translate-y-0" />
    </div>
  );
};

const Noticeboard = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isPaused, setIsPaused] = useState(false);
  const scrollPositionRef = useRef(0);
  const animationRef = useRef<number | null>(null);

  // Fetch scroll speed from settings
  const { data: scrollSpeed = 4 } = useQuery({
    queryKey: ["noticeboard-scroll-speed"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payment_settings")
        .select("setting_value")
        .eq("setting_key", "noticeboard_scroll_speed")
        .single();
      if (error) return 4;
      return parseInt(data?.setting_value || "4", 10);
    },
  });

  const { data: notices = [] } = useQuery({
    queryKey: ["public-noticeboard"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("noticeboard")
        .select("id, content, notice_type, priority")
        .eq("is_active", true)
        .order("priority", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data as Notice[];
    },
    refetchInterval: 30000,
  });

  // Subscribe to realtime changes
  useEffect(() => {
    const channel = supabase
      .channel("noticeboard-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "noticeboard" },
        () => {
          // Refetch on any change
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // JavaScript-based continuous scroll animation (Nokia snake style)
  const animate = useCallback(() => {
    if (!scrollRef.current || isPaused) {
      animationRef.current = requestAnimationFrame(animate);
      return;
    }

    const scrollContainer = scrollRef.current;
    const halfHeight = scrollContainer.scrollHeight / 2;
    
    // Speed: pixels per frame (lower scrollSpeed = faster)
    const speed = 0.5 / (scrollSpeed / 4);
    
    scrollPositionRef.current += speed;
    
    // When we've scrolled past half (the first set), reset to 0 (seamless loop)
    if (scrollPositionRef.current >= halfHeight) {
      scrollPositionRef.current = 0;
    }
    
    scrollContainer.style.transform = `translateY(-${scrollPositionRef.current}px)`;
    
    animationRef.current = requestAnimationFrame(animate);
  }, [isPaused, scrollSpeed]);

  useEffect(() => {
    if (notices.length > 0) {
      animationRef.current = requestAnimationFrame(animate);
    }
    
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [animate, notices.length]);

  // Always show the noticeboard section
  return (
    <section className="py-8 bg-gradient-to-br from-secondary via-muted to-secondary relative overflow-hidden">
      {/* Background pattern */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute inset-0" style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.4'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
        }} />
      </div>

      <div className="container mx-auto px-4 relative z-10">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-accent/20 rounded-lg">
            <Bell className="h-6 w-6 text-accent" />
          </div>
          <h2 className="text-2xl font-bold text-foreground">Notice Board</h2>
          <div className="flex-1 h-px bg-gradient-to-r from-accent/50 to-transparent" />
        </div>

        <div
          ref={containerRef}
          className="relative bg-card/50 backdrop-blur-sm rounded-xl border border-border overflow-hidden"
          style={{ height: "280px" }}
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onTouchStart={() => setIsPaused(true)}
          onTouchEnd={() => setIsPaused(false)}
        >
          {notices.length === 0 ? (
            // Empty state
            <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground">
              <Bell className="h-12 w-12 mb-4 opacity-40" />
              <p className="text-lg font-medium">No Notices</p>
              <p className="text-sm">Check back later for updates</p>
            </div>
          ) : (
            <>
              {/* Gradient overlays for smooth scroll effect */}
              <div className="absolute top-0 left-0 right-0 h-12 bg-gradient-to-b from-card/90 to-transparent z-10 pointer-events-none" />
              <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-card/90 to-transparent z-10 pointer-events-none" />

              {/* Scrolling wrapper - JS controlled for seamless Nokia snake loop */}
              <div 
                ref={scrollRef}
                className={cn(
                  "will-change-transform",
                  isPaused && "overflow-y-auto"
                )}
                style={{
                  overflowY: isPaused ? 'auto' : 'hidden',
                  maxHeight: isPaused ? '280px' : 'none',
                }}
              >
                {/* First set of notices */}
                <div className="space-y-4 px-6 py-4">
                  {notices.map((notice, index) => (
                    <NoticeItem key={`first-${notice.id}-${index}`} notice={notice} />
                  ))}
                </div>
                {/* Second set of notices for seamless loop */}
                <div className="space-y-4 px-6 py-4">
                  {notices.map((notice, index) => (
                    <NoticeItem key={`second-${notice.id}-${index}`} notice={notice} />
                  ))}
                </div>
              </div>

              {/* Pause indicator */}
              {isPaused && (
                <div className="absolute bottom-4 right-4 z-20 px-3 py-1 bg-accent/80 text-accent-foreground text-xs rounded-full">
                  Paused - Scroll to read
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
};

export default Noticeboard;
