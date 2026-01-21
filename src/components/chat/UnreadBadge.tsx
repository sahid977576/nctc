import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";

interface UnreadBadgeProps {
  userId: string;
  type: "dm" | "course";
  courseId?: string;
  className?: string;
}

const UnreadBadge = ({ userId, type, courseId, className }: UnreadBadgeProps) => {
  const { data: count = 0 } = useQuery({
    queryKey: ["unread-count", userId, type, courseId],
    queryFn: async () => {
      if (type === "dm") {
        const { count, error } = await supabase
          .from("direct_messages")
          .select("*", { count: "exact", head: true })
          .eq("receiver_id", userId)
          .eq("is_read", false);

        if (error) throw error;
        return count || 0;
      } else if (type === "course" && courseId) {
        // For course messages, we'd need to track read status per user
        // This is a simplified version that just shows if there are recent messages
        const oneDayAgo = new Date();
        oneDayAgo.setDate(oneDayAgo.getDate() - 1);

        const { count, error } = await supabase
          .from("course_messages")
          .select("*", { count: "exact", head: true })
          .eq("course_id", courseId)
          .neq("sender_id", userId)
          .gte("created_at", oneDayAgo.toISOString());

        if (error) throw error;
        return count || 0;
      }
      return 0;
    },
    refetchInterval: 30000,
    enabled: !!userId,
  });

  if (count === 0) return null;

  return (
    <Badge className={`bg-destructive text-destructive-foreground ${className}`}>
      {count > 99 ? "99+" : count}
    </Badge>
  );
};

export default UnreadBadge;
