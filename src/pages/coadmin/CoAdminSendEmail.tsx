import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import EmailComposer from "@/components/email/EmailComposer";

const CoAdminSendEmail = () => {
  const { profile } = useAuth();
  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Co-Admin"} userSubtitle="Co-Admin">
      <EmailComposer senderRole="co_admin" />
    </DashboardLayout>
  );
};

export default CoAdminSendEmail;
