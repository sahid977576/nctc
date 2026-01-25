import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

interface MessageDeleteButtonProps {
  messageId: string;
  messageType: "direct" | "group";
  isOwnMessage: boolean;
  className?: string;
}

export function MessageDeleteButton({
  messageId,
  messageType,
  isOwnMessage,
  className,
}: MessageDeleteButtonProps) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();

  const deleteMessage = useMutation({
    mutationFn: async () => {
      const table = messageType === "direct" ? "direct_messages" : "group_messages";
      const { error } = await supabase
        .from(table)
        .delete()
        .eq("id", messageId);

      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Message deleted");
      queryClient.invalidateQueries({ queryKey: messageType === "direct" ? ["dm-messages"] : ["group-messages"] });
      queryClient.invalidateQueries({ queryKey: messageType === "direct" ? ["admin-dm-messages"] : ["group-messages"] });
      setOpen(false);
    },
    onError: (error) => {
      console.error("Failed to delete message:", error);
      toast.error("Failed to delete message");
    },
  });

  // Only show delete button for own messages
  if (!isOwnMessage) return null;

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={`h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive hover:bg-destructive/10 ${className}`}
          title="Delete message"
        >
          <Trash2 className="w-3 h-3" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Message</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to delete this message? This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => deleteMessage.mutate()}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            disabled={deleteMessage.isPending}
          >
            {deleteMessage.isPending ? "Deleting..." : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
