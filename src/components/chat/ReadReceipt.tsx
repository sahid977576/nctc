import { Check, CheckCheck } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface ReadReceiptProps {
  isRead: boolean;
  readAt?: string | null;
  isSent?: boolean;
  className?: string;
}

export function ReadReceipt({ isRead, readAt, isSent = true, className }: ReadReceiptProps) {
  if (!isSent) return null;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className={cn("inline-flex items-center", className)}>
            {isRead ? (
              <CheckCheck className="h-3.5 w-3.5 text-primary" />
            ) : (
              <Check className="h-3.5 w-3.5 text-muted-foreground" />
            )}
          </span>
        </TooltipTrigger>
        <TooltipContent side="left" className="text-xs">
          {isRead ? (
            readAt ? (
              <>Seen {format(new Date(readAt), "MMM d, h:mm a")}</>
            ) : (
              "Seen"
            )
          ) : (
            "Delivered"
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}