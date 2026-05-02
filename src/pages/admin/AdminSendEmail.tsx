import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import EmailComposer from "@/components/email/EmailComposer";

const AdminSendEmail = () => {
  const { profile } = useAuth();
  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Admin"}>
      <EmailComposer senderRole="admin" />
    </DashboardLayout>
  );
};

export default AdminSendEmail;
