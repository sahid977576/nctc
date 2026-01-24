import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { AdminDirectMessages } from "@/components/chat/AdminDirectMessages";
import { GroupMessages } from "@/components/chat/GroupMessages";
import { AIAssistantChat } from "@/components/chat/AIAssistantChat";
import { MessageSearch } from "@/components/chat/MessageSearch";
import { BroadcastMessage } from "@/components/chat/BroadcastMessage";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MessageCircle, Bot, Users, UsersRound, Search, Megaphone } from "lucide-react";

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
          <TabsList className="grid w-full max-w-2xl grid-cols-5">
            <TabsTrigger value="direct" className="gap-2">
              <Users className="h-4 w-4" />
              <span className="hidden sm:inline">Direct</span>
            </TabsTrigger>
            <TabsTrigger value="groups" className="gap-2">
              <UsersRound className="h-4 w-4" />
              <span className="hidden sm:inline">Groups</span>
            </TabsTrigger>
            <TabsTrigger value="broadcast" className="gap-2">
              <Megaphone className="h-4 w-4" />
              <span className="hidden sm:inline">Broadcast</span>
            </TabsTrigger>
            <TabsTrigger value="search" className="gap-2">
              <Search className="h-4 w-4" />
              <span className="hidden sm:inline">Search</span>
            </TabsTrigger>
            <TabsTrigger value="ai" className="gap-2">
              <Bot className="h-4 w-4" />
              <span className="hidden sm:inline">AI</span>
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

          <TabsContent value="broadcast" className="mt-4">
            <BroadcastMessage
              currentUserId={profile.id}
              currentUserName={profile.full_name}
            />
          </TabsContent>

          <TabsContent value="search" className="mt-4">
            <MessageSearch currentUserId={profile.id} />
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
