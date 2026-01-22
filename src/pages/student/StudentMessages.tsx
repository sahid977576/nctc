import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import DirectMessages from "@/components/chat/DirectMessages";
import { AIAssistantChat } from "@/components/chat/AIAssistantChat";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MessageCircle, Bot, Users } from "lucide-react";

const StudentMessages = () => {
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState("teachers");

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
          <p className="text-muted-foreground">Chat with teachers or get help from AI</p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="teachers" className="gap-2">
              <Users className="h-4 w-4" />
              Teachers
            </TabsTrigger>
            <TabsTrigger value="ai" className="gap-2">
              <Bot className="h-4 w-4" />
              AI Assistant
            </TabsTrigger>
          </TabsList>

          <TabsContent value="teachers" className="mt-4">
            <DirectMessages
              currentUserId={profile.id}
              currentUserName={profile.full_name}
              userRole="student"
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

export default StudentMessages;
