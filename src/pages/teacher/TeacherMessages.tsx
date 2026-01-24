import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import DirectMessages from "@/components/chat/DirectMessages";
import { AIAssistantChat } from "@/components/chat/AIAssistantChat";
import { StudentPerformanceViewer } from "@/components/teacher/StudentPerformanceViewer";
import { GroupMessages } from "@/components/chat/GroupMessages";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MessageCircle, Bot, Users, BarChart3, UsersRound } from "lucide-react";

const TeacherMessages = () => {
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState("students");

  if (!profile) {
    return (
      <DashboardLayout role="teacher" userName="Teacher">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="teacher" userName={profile.full_name}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-display font-bold flex items-center gap-2">
            <MessageCircle className="w-6 h-6" />
            Messages
          </h1>
          <p className="text-muted-foreground">Chat with students, create groups, or use AI assistant</p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full max-w-2xl grid-cols-4">
            <TabsTrigger value="students" className="gap-2">
              <Users className="h-4 w-4" />
              Students
            </TabsTrigger>
            <TabsTrigger value="groups" className="gap-2">
              <UsersRound className="h-4 w-4" />
              Groups
            </TabsTrigger>
            <TabsTrigger value="performance" className="gap-2">
              <BarChart3 className="h-4 w-4" />
              Performance
            </TabsTrigger>
            <TabsTrigger value="ai" className="gap-2">
              <Bot className="h-4 w-4" />
              AI Assistant
            </TabsTrigger>
          </TabsList>

          <TabsContent value="students" className="mt-4">
            <DirectMessages
              currentUserId={profile.id}
              currentUserName={profile.full_name}
              userRole="teacher"
            />
          </TabsContent>

          <TabsContent value="groups" className="mt-4">
            <GroupMessages
              currentUserId={profile.id}
              currentUserName={profile.full_name}
              userRole="teacher"
            />
          </TabsContent>

          <TabsContent value="performance" className="mt-4">
            <StudentPerformanceViewer teacherId={profile.id} />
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

export default TeacherMessages;
