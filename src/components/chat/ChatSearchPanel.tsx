import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { X, Search, ChevronUp, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface Message {
  id: string;
  content: string | null;
  created_at: string;
}

interface ChatSearchPanelProps {
  messages: Message[];
  isOpen: boolean;
  onClose: () => void;
  onNavigateToMessage: (messageId: string) => void;
}

export function ChatSearchPanel({
  messages,
  isOpen,
  onClose,
  onNavigateToMessage,
}: ChatSearchPanelProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [matchedMessages, setMatchedMessages] = useState<Message[]>([]);
  const [currentMatchIndex, setCurrentMatchIndex] = useState(0);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setMatchedMessages([]);
      setCurrentMatchIndex(0);
      return;
    }

    const query = searchQuery.toLowerCase();
    const matches = messages.filter(
      (msg) => msg.content && msg.content.toLowerCase().includes(query)
    );
    setMatchedMessages(matches);
    setCurrentMatchIndex(0);

    // Navigate to first match
    if (matches.length > 0) {
      onNavigateToMessage(matches[0].id);
    }
  }, [searchQuery, messages, onNavigateToMessage]);

  const navigateToNext = () => {
    if (matchedMessages.length === 0) return;
    const nextIndex = (currentMatchIndex + 1) % matchedMessages.length;
    setCurrentMatchIndex(nextIndex);
    onNavigateToMessage(matchedMessages[nextIndex].id);
  };

  const navigateToPrev = () => {
    if (matchedMessages.length === 0) return;
    const prevIndex = (currentMatchIndex - 1 + matchedMessages.length) % matchedMessages.length;
    setCurrentMatchIndex(prevIndex);
    onNavigateToMessage(matchedMessages[prevIndex].id);
  };

  const handleClose = () => {
    setSearchQuery("");
    setMatchedMessages([]);
    setCurrentMatchIndex(0);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="absolute top-0 left-0 right-0 z-10 bg-background border-b p-2 shadow-sm">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search in conversation..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 pr-20"
            autoFocus
          />
          {searchQuery && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {matchedMessages.length > 0 ? (
                <Badge variant="secondary" className="text-xs px-2 py-0.5">
                  {currentMatchIndex + 1} / {matchedMessages.length}
                </Badge>
              ) : (
                <span className="text-xs text-muted-foreground">No results</span>
              )}
            </div>
          )}
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={navigateToPrev}
            disabled={matchedMessages.length === 0}
            title="Previous match"
          >
            <ChevronUp className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={navigateToNext}
            disabled={matchedMessages.length === 0}
            title="Next match"
          >
            <ChevronDown className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={handleClose}
            title="Close search"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
