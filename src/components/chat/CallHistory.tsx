import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Phone, Video, PhoneMissed, PhoneOutgoing, PhoneIncoming, Clock, ArrowLeft } from "lucide-react";
import { format, formatDistanceToNow, isToday, isYesterday } from "date-fns";

interface CallHistoryProps {
  currentUserId: string;
  onCallBack: (contactId: string, contactName: string, contactAvatar: string | null, callType: "video" | "audio") => void;
  onBack: () => void;
}

interface CallRecord {
  id: string;
  caller_id: string;
  receiver_id: string;
  room_name: string;
  call_type: "video" | "audio";
  status: string;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
  contact_name: string;
  contact_avatar: string | null;
  is_outgoing: boolean;
}

const CallHistory = ({ currentUserId, onCallBack, onBack }: CallHistoryProps) => {
  const { data: callHistory = [], isLoading } = useQuery({
    queryKey: ["call-history", currentUserId],
    queryFn: async () => {
      // Fetch calls where user is either caller or receiver
      const { data: calls, error } = await supabase
        .from("video_calls")
        .select("*")
        .or(`caller_id.eq.${currentUserId},receiver_id.eq.${currentUserId}`)
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) throw error;
      if (!calls || calls.length === 0) return [];

      // Get all unique contact IDs
      const contactIds = [...new Set(calls.map(call => 
        call.caller_id === currentUserId ? call.receiver_id : call.caller_id
      ))];

      // Fetch contact profiles
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url")
        .in("id", contactIds);

      const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);

      // Map calls with contact info
      return calls.map(call => {
        const isOutgoing = call.caller_id === currentUserId;
        const contactId = isOutgoing ? call.receiver_id : call.caller_id;
        const contact = profileMap.get(contactId);

        return {
          ...call,
          contact_name: contact?.full_name || "Unknown",
          contact_avatar: contact?.avatar_url || null,
          is_outgoing: isOutgoing,
        } as CallRecord;
      });
    },
  });

  const getCallDuration = (startedAt: string | null, endedAt: string | null): string => {
    if (!startedAt || !endedAt) return "";
    
    const start = new Date(startedAt).getTime();
    const end = new Date(endedAt).getTime();
    const durationMs = end - start;
    
    if (durationMs < 0) return "";
    
    const seconds = Math.floor(durationMs / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  };

  const formatCallDate = (dateString: string) => {
    const date = new Date(dateString);
    if (isToday(date)) {
      return format(date, "h:mm a");
    } else if (isYesterday(date)) {
      return `Yesterday, ${format(date, "h:mm a")}`;
    }
    return format(date, "MMM d, h:mm a");
  };

  const getCallStatusIcon = (call: CallRecord) => {
    if (call.status === "missed") {
      return <PhoneMissed className="w-4 h-4 text-destructive" />;
    }
    if (call.is_outgoing) {
      return <PhoneOutgoing className="w-4 h-4 text-success" />;
    }
    return <PhoneIncoming className="w-4 h-4 text-primary" />;
  };

  const getCallStatusText = (call: CallRecord) => {
    if (call.status === "missed") {
      return call.is_outgoing ? "No answer" : "Missed";
    }
    if (call.status === "ended") {
      const duration = getCallDuration(call.started_at, call.ended_at);
      return duration ? duration : "Ended";
    }
    if (call.status === "active") {
      return "Ongoing";
    }
    return call.status;
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  // Group calls by date
  const groupedCalls = callHistory.reduce((groups, call) => {
    const date = new Date(call.created_at);
    let key: string;
    
    if (isToday(date)) {
      key = "Today";
    } else if (isYesterday(date)) {
      key = "Yesterday";
    } else {
      key = format(date, "MMMM d, yyyy");
    }
    
    if (!groups[key]) {
      groups[key] = [];
    }
    groups[key].push(call);
    return groups;
  }, {} as Record<string, CallRecord[]>);

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 p-4 border-b">
        <Button variant="ghost" size="icon" onClick={onBack}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="flex items-center gap-2">
          <Clock className="w-5 h-5 text-primary" />
          <h3 className="font-semibold">Call History</h3>
        </div>
      </div>

      {/* Call List */}
      <ScrollArea className="flex-1">
        {isLoading ? (
          <div className="flex items-center justify-center h-32">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
          </div>
        ) : callHistory.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 text-muted-foreground">
            <Phone className="w-8 h-8 mb-2 opacity-50" />
            <p>No call history yet</p>
          </div>
        ) : (
          <div className="p-2">
            {Object.entries(groupedCalls).map(([dateGroup, calls]) => (
              <div key={dateGroup} className="mb-4">
                <p className="text-xs text-muted-foreground font-medium px-2 py-1 sticky top-0 bg-background">
                  {dateGroup}
                </p>
                {calls.map((call) => (
                  <div
                    key={call.id}
                    className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    {/* Avatar */}
                    <div className="relative">
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={call.contact_avatar || undefined} />
                        <AvatarFallback className="text-sm">
                          {getInitials(call.contact_name)}
                        </AvatarFallback>
                      </Avatar>
                      {/* Call type indicator */}
                      <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-background border flex items-center justify-center">
                        {call.call_type === "video" ? (
                          <Video className="w-3 h-3" />
                        ) : (
                          <Phone className="w-3 h-3" />
                        )}
                      </div>
                    </div>

                    {/* Call Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium truncate">{call.contact_name}</span>
                        {call.status === "missed" && !call.is_outgoing && (
                          <Badge variant="destructive" className="text-[10px] px-1.5 py-0">
                            Missed
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        {getCallStatusIcon(call)}
                        <span>{getCallStatusText(call)}</span>
                        <span>•</span>
                        <span>{formatCallDate(call.created_at)}</span>
                      </div>
                    </div>

                    {/* Callback Button */}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="shrink-0"
                      onClick={() => onCallBack(
                        call.is_outgoing ? call.receiver_id : call.caller_id,
                        call.contact_name,
                        call.contact_avatar,
                        call.call_type
                      )}
                    >
                      {call.call_type === "video" ? (
                        <Video className="w-5 h-5 text-primary" />
                      ) : (
                        <Phone className="w-5 h-5 text-primary" />
                      )}
                    </Button>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
};

export default CallHistory;
