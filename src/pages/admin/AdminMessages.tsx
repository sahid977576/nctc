import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { AdminDirectMessages } from "@/components/chat/AdminDirectMessages";
import { GroupMessages } from "@/components/chat/GroupMessages";
import { AIAssistantChat } from "@/components/chat/AIAssistantChat";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MessageCircle, Bot, Users, UsersRound } from "lucide-react";

const AdminMessages = () => {
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState("direct");

  if (!profile) {
    return (
      <DashboardLayout role="admin" userName="Admin">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="admin" userName={profile.full_name}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-display font-bold flex items-center gap-2">
            <MessageCircle className="w-6 h-6" />
            Messages
          </h1>
          <p className="text-muted-foreground">Send messages to students, teachers, or groups</p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full max-w-lg grid-cols-3">
            <TabsTrigger value="direct" className="gap-2">
              <Users className="h-4 w-4" />
              Direct Messages
            </TabsTrigger>
            <TabsTrigger value="groups" className="gap-2">
              <UsersRound className="h-4 w-4" />
              Groups
            </TabsTrigger>
            <TabsTrigger value="ai" className="gap-2">
              <Bot className="h-4 w-4" />
              AI Assistant
            </TabsTrigger>
          </TabsList>

          <TabsContent value="direct" className="mt-4">
            <AdminDirectMessages
              currentUserId={profile.id}
              currentUserName={profile.full_name}
            />
          </TabsContent>

          <TabsContent value="groups" className="mt-4">
            <GroupMessages
              currentUserId={profile.id}
              currentUserName={profile.full_name}
              userRole="admin"
            />
          </TabsContent>

          <TabsContent value="ai" className="mt-4">
            <div className="h-[600px]">
              <AIAssistantChat />
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default AdminMessages;
