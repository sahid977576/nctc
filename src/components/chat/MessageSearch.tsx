import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Search, MessageCircle, Users, UserCircle } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface MessageSearchProps {
  currentUserId: string;
}

interface SearchResult {
  id: string;
  content: string;
  created_at: string;
  type: "direct" | "group";
  sender_name: string;
  sender_avatar: string | null;
  context_name: string; // Group name or contact name
  context_id: string;
}

export function MessageSearch({ currentUserId }: MessageSearchProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  // Debounce search query
  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    const timer = setTimeout(() => {
      setDebouncedQuery(value);
    }, 300);
    return () => clearTimeout(timer);
  };

  // Search direct messages
  const { data: directResults = [], isLoading: directLoading } = useQuery({
    queryKey: ["search-direct-messages", debouncedQuery, currentUserId],
    queryFn: async () => {
      if (!debouncedQuery.trim() || debouncedQuery.length < 2) return [];

      const { data, error } = await supabase
        .from("direct_messages")
        .select("id, content, created_at, sender_id, receiver_id")
        .or(`sender_id.eq.${currentUserId},receiver_id.eq.${currentUserId}`)
        .ilike("content", `%${debouncedQuery}%`)
        .order("created_at", { ascending: false })
        .limit(20);

      if (error) throw error;

      // Get sender info
      const senderIds = [...new Set(data?.map((m) => m.sender_id) || [])];
      const receiverIds = [...new Set(data?.map((m) => m.receiver_id) || [])];
      const allUserIds = [...new Set([...senderIds, ...receiverIds])];

      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url")
        .in("id", allUserIds);

      const profileMap = new Map(profiles?.map((p) => [p.id, p]) || []);

      return (data || []).map((msg) => {
        const sender = profileMap.get(msg.sender_id);
        const otherUserId = msg.sender_id === currentUserId ? msg.receiver_id : msg.sender_id;
        const otherUser = profileMap.get(otherUserId);

        return {
          id: msg.id,
          content: msg.content || "",
          created_at: msg.created_at,
          type: "direct" as const,
          sender_name: sender?.full_name || "Unknown",
          sender_avatar: sender?.avatar_url || null,
          context_name: otherUser?.full_name || "Unknown",
          context_id: otherUserId,
        };
      });
    },
    enabled: debouncedQuery.length >= 2,
  });

  // Search group messages
  const { data: groupResults = [], isLoading: groupLoading } = useQuery({
    queryKey: ["search-group-messages", debouncedQuery, currentUserId],
    queryFn: async () => {
      if (!debouncedQuery.trim() || debouncedQuery.length < 2) return [];

      // First get groups user is member of
      const { data: memberGroups } = await supabase
        .from("group_members")
        .select("group_id")
        .eq("user_id", currentUserId);

      const groupIds = memberGroups?.map((g) => g.group_id) || [];
      if (groupIds.length === 0) return [];

      const { data, error } = await supabase
        .from("group_messages")
        .select("id, content, created_at, sender_id, group_id")
        .in("group_id", groupIds)
        .ilike("content", `%${debouncedQuery}%`)
        .order("created_at", { ascending: false })
        .limit(20);

      if (error) throw error;

      // Get sender and group info
      const senderIds = [...new Set(data?.map((m) => m.sender_id) || [])];
      const msgGroupIds = [...new Set(data?.map((m) => m.group_id) || [])];

      const [{ data: profiles }, { data: groups }] = await Promise.all([
        supabase.from("profiles").select("id, full_name, avatar_url").in("id", senderIds),
        supabase.from("message_groups").select("id, name").in("id", msgGroupIds),
      ]);

      const profileMap = new Map(profiles?.map((p) => [p.id, p]) || []);
      const groupMap = new Map(groups?.map((g) => [g.id, g]) || []);

      return (data || []).map((msg) => {
        const sender = profileMap.get(msg.sender_id);
        const group = groupMap.get(msg.group_id);

        return {
          id: msg.id,
          content: msg.content || "",
          created_at: msg.created_at,
          type: "group" as const,
          sender_name: sender?.full_name || "Unknown",
          sender_avatar: sender?.avatar_url || null,
          context_name: group?.name || "Unknown Group",
          context_id: msg.group_id,
        };
      });
    },
    enabled: debouncedQuery.length >= 2,
  });

  const allResults = [...directResults, ...groupResults].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  const isLoading = directLoading || groupLoading;

  const highlightMatch = (text: string, query: string) => {
    if (!query.trim()) return text;
    const regex = new RegExp(`(${query})`, "gi");
    const parts = text.split(regex);
    return parts.map((part, i) =>
      regex.test(part) ? (
        <mark key={i} className="bg-yellow-200 dark:bg-yellow-800 rounded px-0.5">
          {part}
        </mark>
      ) : (
        part
      )
    );
  };

  return (
    <Card className="h-[600px] flex flex-col">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg flex items-center gap-2">
          <Search className="h-5 w-5" />
          Search Messages
        </CardTitle>
        <div className="relative mt-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search across all conversations..."
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="pl-9"
          />
        </div>
        {debouncedQuery.length >= 2 && (
          <p className="text-xs text-muted-foreground mt-2">
            Found {allResults.length} results for "{debouncedQuery}"
          </p>
        )}
      </CardHeader>
      <CardContent className="flex-1 p-0">
        <ScrollArea className="h-full">
          {!debouncedQuery.trim() || debouncedQuery.length < 2 ? (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
              <MessageCircle className="h-12 w-12 mb-4 opacity-50" />
              <p>Enter at least 2 characters to search</p>
              <p className="text-xs mt-1">Search across direct messages and group chats</p>
            </div>
          ) : isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
            </div>
          ) : allResults.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
              <Search className="h-12 w-12 mb-4 opacity-50" />
              <p>No messages found</p>
              <p className="text-xs mt-1">Try a different search term</p>
            </div>
          ) : (
            <div className="divide-y">
              {allResults.map((result) => (
                <div
                  key={result.id}
                  className="p-4 hover:bg-muted/50 transition-colors cursor-pointer"
                >
                  <div className="flex items-start gap-3">
                    <Avatar className="h-10 w-10 shrink-0">
                      <AvatarImage src={result.sender_avatar || undefined} />
                      <AvatarFallback>
                        {result.sender_name.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm">{result.sender_name}</span>
                        <Badge variant={result.type === "direct" ? "outline" : "secondary"} className="text-xs">
                          {result.type === "direct" ? (
                            <><UserCircle className="h-3 w-3 mr-1" /> Direct</>
                          ) : (
                            <><Users className="h-3 w-3 mr-1" /> {result.context_name}</>
                          )}
                        </Badge>
                        <span className="text-xs text-muted-foreground ml-auto">
                          {format(new Date(result.created_at), "MMM d, h:mm a")}
                        </span>
                      </div>
                      <p className="text-sm mt-1 text-muted-foreground line-clamp-2">
                        {highlightMatch(result.content, debouncedQuery)}
                      </p>
                      {result.type === "direct" && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Conversation with {result.context_name}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}