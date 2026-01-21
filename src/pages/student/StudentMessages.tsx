import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import DirectMessages from "@/components/chat/DirectMessages";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MessageCircle } from "lucide-react";

const StudentMessages = () => {
  const { profile } = useAuth();

  if (!profile) {
    return (
      <DashboardLayout role="student" userName="Student">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="student" userName={profile.full_name} userSubtitle={profile.roll_number || ""}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-display font-bold flex items-center gap-2">
            <MessageCircle className="w-6 h-6" />
            Messages
          </h1>
          <p className="text-muted-foreground">Chat with your teachers</p>
        </div>

        <DirectMessages
          currentUserId={profile.id}
          currentUserName={profile.full_name}
          userRole="student"
        />
      </div>
    </DashboardLayout>
  );
};

export default StudentMessages;
