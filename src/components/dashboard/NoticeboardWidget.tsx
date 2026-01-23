import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Bell, Calendar, Video, AlertTriangle, Info, Megaphone, Sparkles, Clock, GraduationCap, Trophy, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

interface Notice {
  id: string;
  content: string;
  notice_type: string;
  priority: number;
  created_at: string;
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

const NOTICE_COLORS: Record<string, { bg: string; text: string }> = {
  general: { bg: "bg-blue-500/10", text: "text-blue-500" },
  important: { bg: "bg-amber-500/10", text: "text-amber-500" },
  announcement: { bg: "bg-purple-500/10", text: "text-purple-500" },
  event: { bg: "bg-emerald-500/10", text: "text-emerald-500" },
  live_class_scheduled: { bg: "bg-primary/10", text: "text-primary" },
  live_class_live: { bg: "bg-destructive/10", text: "text-destructive" },
  exam_reminder: { bg: "bg-orange-500/10", text: "text-orange-500" },
  exam: { bg: "bg-indigo-500/10", text: "text-indigo-500" },
  result: { bg: "bg-green-500/10", text: "text-green-500" },
  course: { bg: "bg-cyan-500/10", text: "text-cyan-500" },
  content_update: { bg: "bg-pink-500/10", text: "text-pink-500" },
};

const NOTICE_LABELS: Record<string, string> = {
  general: "Info",
  important: "Important",
  announcement: "News",
  event: "Event",
  live_class_scheduled: "Scheduled",
  live_class_live: "LIVE",
  exam_reminder: "Reminder",
  exam: "Exam",
  result: "Result",
  course: "Course",
  content_update: "Update",
};

const stripHtml = (html: string) => {
  const tmp = document.createElement("div");
  tmp.innerHTML = html;
  return tmp.textContent || tmp.innerText || "";
};

const getTimeAgo = (dateString: string) => {
  const now = new Date();
  const date = new Date(dateString);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

interface NoticeboardWidgetProps {
  variant?: "student" | "teacher" | "admin";
  maxItems?: number;
}

const NoticeboardWidget = ({ variant = "student", maxItems = 5 }: NoticeboardWidgetProps) => {
  const { data: notices = [], isLoading } = useQuery({
    queryKey: ["dashboard-notices", maxItems],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("noticeboard")
        .select("id, content, notice_type, priority, created_at")
        .eq("is_active", true)
        .order("priority", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(maxItems);
      if (error) throw error;
      return data as Notice[];
    },
    refetchInterval: 60000,
  });

  const gradientClass = variant === "admin" 
    ? "from-admin-primary" 
    : variant === "teacher" 
      ? "from-teacher-primary" 
      : "from-student-primary";

  return (
    <Card className="border-border/50 h-full">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className={cn(
              "p-2 rounded-lg bg-gradient-to-br",
              gradientClass,
              "to-primary/80"
            )}>
              <Bell className="h-4 w-4 text-primary-foreground" />
            </div>
            <CardTitle className="text-base font-display">Notices</CardTitle>
          </div>
          <Badge variant="secondary" className="text-xs">
            {notices.length} new
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <ScrollArea className="h-[280px] pr-2">
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-16 rounded-lg bg-muted/50 animate-pulse" />
              ))}
            </div>
          ) : notices.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center py-8">
              <Bell className="h-8 w-8 text-muted-foreground/40 mb-2" />
              <p className="text-sm text-muted-foreground">No notices yet</p>
            </div>
          ) : (
            <div className="space-y-2">
              {notices.map((notice, index) => {
                const Icon = NOTICE_ICONS[notice.notice_type] || Info;
                const colors = NOTICE_COLORS[notice.notice_type] || NOTICE_COLORS.general;
                const label = NOTICE_LABELS[notice.notice_type] || "Notice";
                const isLive = notice.notice_type === "live_class_live";

                return (
                  <div
                    key={notice.id}
                    className={cn(
                      "p-3 rounded-xl border transition-all duration-200",
                      "hover:shadow-md hover:border-border",
                      "bg-card/50 border-border/30",
                      isLive && "border-destructive/40 bg-destructive/5",
                      index === 0 && "animate-fade-in"
                    )}
                  >
                    <div className="flex items-start gap-2.5">
                      <div className={cn(
                        "flex-shrink-0 p-1.5 rounded-lg",
                        colors.bg
                      )}>
                        <Icon className={cn("h-3.5 w-3.5", colors.text)} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge 
                            variant="secondary" 
                            className={cn(
                              "text-[10px] px-1.5 py-0",
                              colors.bg, 
                              colors.text
                            )}
                          >
                            {isLive && <span className="w-1.5 h-1.5 bg-destructive rounded-full mr-1 animate-ping" />}
                            {label}
                          </Badge>
                          <span className="text-[10px] text-muted-foreground">
                            {getTimeAgo(notice.created_at)}
                          </span>
                        </div>
                        <p className="text-xs text-foreground/80 line-clamp-2 leading-relaxed">
                          {stripHtml(notice.content)}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
};

export default NoticeboardWidget;
