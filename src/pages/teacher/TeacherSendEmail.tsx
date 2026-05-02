import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import EmailComposer from "@/components/email/EmailComposer";

const TeacherSendEmail = () => {
  const { profile } = useAuth();
  return (
    <DashboardLayout role="teacher" userName={profile?.full_name || "Teacher"}>
      <EmailComposer senderRole="teacher" />
    </DashboardLayout>
  );
};

export default TeacherSendEmail;
