import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Bell, Calendar, Video, AlertTriangle, Info, Megaphone, Sparkles, Clock, GraduationCap, Trophy, BookOpen } from "lucide-react";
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
  exam_reminder: Clock,
  exam: BookOpen,
  result: Trophy,
  course: GraduationCap,
  content_update: Sparkles,
};

const NOTICE_COLORS: Record<string, { bg: string; border: string; icon: string; glow: string }> = {
  general: { bg: "bg-blue-500/10", border: "border-blue-500/30", icon: "text-blue-500", glow: "shadow-blue-500/20" },
  important: { bg: "bg-amber-500/10", border: "border-amber-500/30", icon: "text-amber-500", glow: "shadow-amber-500/20" },
  announcement: { bg: "bg-purple-500/10", border: "border-purple-500/30", icon: "text-purple-500", glow: "shadow-purple-500/20" },
  event: { bg: "bg-emerald-500/10", border: "border-emerald-500/30", icon: "text-emerald-500", glow: "shadow-emerald-500/20" },
  live_class_scheduled: { bg: "bg-primary/10", border: "border-primary/30", icon: "text-primary", glow: "shadow-primary/20" },
  live_class_live: { bg: "bg-destructive/10", border: "border-destructive/40", icon: "text-destructive", glow: "shadow-destructive/30" },
  exam_reminder: { bg: "bg-orange-500/10", border: "border-orange-500/30", icon: "text-orange-500", glow: "shadow-orange-500/20" },
  exam: { bg: "bg-indigo-500/10", border: "border-indigo-500/30", icon: "text-indigo-500", glow: "shadow-indigo-500/20" },
  result: { bg: "bg-green-500/10", border: "border-green-500/30", icon: "text-green-500", glow: "shadow-green-500/20" },
  course: { bg: "bg-cyan-500/10", border: "border-cyan-500/30", icon: "text-cyan-500", glow: "shadow-cyan-500/20" },
  content_update: { bg: "bg-pink-500/10", border: "border-pink-500/30", icon: "text-pink-500", glow: "shadow-pink-500/20" },
};

const NOTICE_LABELS: Record<string, string> = {
  general: "Info",
  important: "Important",
  announcement: "Announcement",
  event: "Event",
  live_class_scheduled: "Scheduled",
  live_class_live: "LIVE NOW",
  exam_reminder: "Reminder",
  exam: "Exam",
  result: "Result",
  course: "New Course",
  content_update: "Update",
};

// Animation variants for different notice types
const getAnimationStyle = (index: number, noticeType: string): React.CSSProperties => {
  const baseDelay = index * 0.1;
  
  // Different animation origins based on notice type
  const animations: Record<string, React.CSSProperties> = {
    live_class_live: {
      animation: `noticeSlideInLeft 0.6s ease-out ${baseDelay}s both, noticePulse 2s ease-in-out infinite`,
    },
    important: {
      animation: `noticeSlideInRight 0.6s ease-out ${baseDelay}s both, noticeShake 0.5s ease-in-out ${baseDelay + 0.6}s`,
    },
    announcement: {
      animation: `noticeFadeInUp 0.7s ease-out ${baseDelay}s both`,
    },
    exam_reminder: {
      animation: `noticeSlideInLeft 0.5s ease-out ${baseDelay}s both, noticeBounce 0.6s ease-out ${baseDelay + 0.5}s`,
    },
    result: {
      animation: `noticeScaleIn 0.6s ease-out ${baseDelay}s both`,
    },
    course: {
      animation: `noticeSlideInRight 0.6s ease-out ${baseDelay}s both`,
    },
  };

  return animations[noticeType] || {
    animation: `noticeFadeInUp 0.5s ease-out ${baseDelay}s both`,
  };
};

// NoticeItem component for rendering individual notices
const NoticeItem = ({ notice, index, isNew }: { notice: Notice; index: number; isNew?: boolean }) => {
  const Icon = NOTICE_ICONS[notice.notice_type] || Info;
  const colors = NOTICE_COLORS[notice.notice_type] || NOTICE_COLORS.general;
  const label = NOTICE_LABELS[notice.notice_type] || "Notice";
  const isLive = notice.notice_type === "live_class_live";
  const isImportant = notice.notice_type === "important";

  return (
    <div
      className={cn(
        "group relative flex flex-col gap-3 p-4 rounded-2xl transition-all duration-300",
        "bg-card/80 backdrop-blur-sm border-2",
        colors.border,
        "shadow-lg hover:shadow-xl",
        colors.glow,
        "transform hover:scale-[1.01]",
        isLive && "ring-2 ring-destructive/50",
        isNew && "ring-2 ring-primary/50"
      )}
      style={getAnimationStyle(index, notice.notice_type)}
    >
      {/* New badge for fresh notices */}
      {isNew && (
        <div className="absolute -top-2 -right-2 z-10">
          <span className="inline-flex items-center px-2 py-0.5 bg-primary text-primary-foreground text-[10px] font-bold uppercase rounded-full shadow-lg animate-bounce">
            New!
          </span>
        </div>
      )}

      {/* Header with icon and label */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className={cn(
            "flex-shrink-0 p-2.5 rounded-xl transition-all duration-300",
            colors.bg,
            isLive && "animate-bounce"
          )}>
            <Icon className={cn("h-5 w-5", colors.icon)} />
          </div>
          <span className={cn(
            "inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide",
            colors.bg,
            colors.icon
          )}>
            {isLive && <span className="w-2 h-2 bg-destructive rounded-full mr-1.5 animate-ping" />}
            {label}
          </span>
        </div>
        {isImportant && (
          <span className="text-amber-500 animate-pulse">
            <AlertTriangle className="h-4 w-4" />
          </span>
        )}
      </div>

      {/* Content */}
      <div 
        className={cn(
          "text-foreground/85 text-sm leading-relaxed",
          "[&_strong]:text-foreground [&_strong]:font-semibold",
          "[&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_a]:hover:text-primary/80",
          isLive && "text-foreground font-medium"
        )}
        dangerouslySetInnerHTML={{ __html: notice.content }}
      />

      {/* Decorative gradient line */}
      <div className={cn(
        "absolute bottom-0 left-4 right-4 h-0.5 rounded-full opacity-50",
        "bg-gradient-to-r from-transparent via-current to-transparent",
        colors.icon
      )} />
    </div>
  );
};

const Noticeboard = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isPaused, setIsPaused] = useState(false);
  const scrollPositionRef = useRef(0);
  const animationRef = useRef<number | null>(null);
  const [previousNoticeIds, setPreviousNoticeIds] = useState<Set<string>>(new Set());
  const [newNoticeIds, setNewNoticeIds] = useState<Set<string>>(new Set());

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

  // Track new notices for animation
  useEffect(() => {
    if (notices.length > 0) {
      const currentIds = new Set(notices.map(n => n.id));
      
      // Find new notices (in current but not in previous)
      const newIds = new Set<string>();
      currentIds.forEach(id => {
        if (!previousNoticeIds.has(id) && previousNoticeIds.size > 0) {
          newIds.add(id);
        }
      });

      if (newIds.size > 0) {
        setNewNoticeIds(newIds);
        // Clear "new" status after 5 seconds
        setTimeout(() => setNewNoticeIds(new Set()), 5000);
      }

      setPreviousNoticeIds(currentIds);
    }
  }, [notices]);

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

  return (
    <section className="py-8 md:py-12 relative overflow-hidden">
      {/* Modern gradient background */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-background to-accent/5" />
      
      {/* Animated background orbs */}
      <div className="absolute top-10 left-10 w-32 h-32 bg-primary/10 rounded-full blur-3xl animate-pulse" />
      <div className="absolute bottom-10 right-10 w-40 h-40 bg-accent/10 rounded-full blur-3xl animate-pulse delay-1000" />

      <div className="container mx-auto px-4 relative z-10">
        {/* Modern header */}
        <div className="flex items-center gap-4 mb-6">
          <div className="relative">
            <div className="absolute inset-0 bg-primary/20 rounded-2xl blur-lg animate-pulse" />
            <div className="relative p-3 bg-gradient-to-br from-primary to-primary/80 rounded-2xl shadow-lg shadow-primary/20">
              <Bell className="h-6 w-6 text-primary-foreground" />
            </div>
          </div>
          <div>
            <h2 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
              Notice Board
            </h2>
            <p className="text-xs md:text-sm text-muted-foreground mt-0.5">
              Stay updated with latest announcements
            </p>
          </div>
        </div>

        {/* Main notice container */}
        <div
          ref={containerRef}
          className={cn(
            "relative rounded-3xl border-2 border-border/50 overflow-hidden",
            "bg-gradient-to-b from-card/90 via-card/70 to-card/90 backdrop-blur-md",
            "shadow-2xl shadow-black/5"
          )}
          style={{ height: "320px" }}
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onTouchStart={() => setIsPaused(true)}
          onTouchEnd={() => setIsPaused(false)}
        >
          {notices.length === 0 ? (
            // Empty state with modern design
            <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground">
              <div className="relative mb-4">
                <div className="absolute inset-0 bg-muted/30 rounded-full blur-xl" />
                <div className="relative p-4 bg-muted/50 rounded-full">
                  <Bell className="h-10 w-10 opacity-40" />
                </div>
              </div>
              <p className="text-lg font-semibold">No Notices Yet</p>
              <p className="text-sm opacity-70">Check back later for updates</p>
            </div>
          ) : (
            <>
              {/* Gradient overlays for smooth scroll effect */}
              <div className="absolute top-0 left-0 right-0 h-16 bg-gradient-to-b from-card via-card/80 to-transparent z-10 pointer-events-none" />
              <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-card via-card/80 to-transparent z-10 pointer-events-none" />

              {/* Scrolling wrapper */}
              <div 
                ref={scrollRef}
                className={cn(
                  "will-change-transform",
                  isPaused && "overflow-y-auto"
                )}
                style={{
                  overflowY: isPaused ? 'auto' : 'hidden',
                  maxHeight: isPaused ? '320px' : 'none',
                }}
              >
                {/* First set of notices */}
                <div className="space-y-4 px-4 md:px-6 py-6">
                  {notices.map((notice, index) => (
                    <NoticeItem 
                      key={`first-${notice.id}-${index}`} 
                      notice={notice} 
                      index={index}
                      isNew={newNoticeIds.has(notice.id)}
                    />
                  ))}
                </div>
                {/* Second set of notices for seamless loop */}
                <div className="space-y-4 px-4 md:px-6 py-6">
                  {notices.map((notice, index) => (
                    <NoticeItem 
                      key={`second-${notice.id}-${index}`} 
                      notice={notice} 
                      index={index}
                    />
                  ))}
                </div>
              </div>

              {/* Pause indicator - modernized */}
              {isPaused && (
                <div className="absolute bottom-4 right-4 z-20 px-4 py-2 bg-primary/90 text-primary-foreground text-xs font-medium rounded-full shadow-lg shadow-primary/30 backdrop-blur-sm flex items-center gap-2">
                  <span className="w-2 h-2 bg-primary-foreground rounded-full animate-pulse" />
                  Touch to scroll
                </div>
              )}
            </>
          )}
        </div>

        {/* Bottom decorative element */}
        <div className="flex justify-center mt-4">
          <div className="flex gap-1.5">
            {[...Array(3)].map((_, i) => (
              <div
                key={i}
                className={cn(
                  "w-2 h-2 rounded-full transition-all duration-300",
                  i === 1 ? "bg-primary w-6" : "bg-muted-foreground/30"
                )}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Noticeboard;
