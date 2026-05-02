import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Shield, Lock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const SECTION_ROUTES: Record<string, string> = {
  dashboard: "/admin",
  students: "/admin/students",
  courses: "/admin/courses",
  teachers: "/admin/teachers",
  exams: "/admin/exams",
  performance: "/admin/student-performance",
  certificates: "/admin/certificates",
  cert_templates: "/admin/certificates/templates",
  id_card_templates: "/admin/id-cards/templates",
  teacher_docs: "/admin/teacher-documents",
  payments: "/admin/payments",
  live_classes: "/admin/live-classes",
  messages: "/admin/messages",
  banners: "/admin/banners",
  noticeboard: "/admin/noticeboard",
  contact_messages: "/admin/contact-submissions",
  support_tickets: "/admin/support-tickets",
  send_email: "/coadmin/send-email",
  referrals: "/admin/referrals",
  login_activity: "/admin/login-activity",
  settings: "/admin/settings",
};

const SECTION_LABELS: Record<string, string> = {
  dashboard: "Dashboard", students: "Students", courses: "Courses", teachers: "Teachers",
  exams: "Exams", performance: "Performance", certificates: "Certificates",
  cert_templates: "Cert. Templates", id_card_templates: "ID Card Templates",
  teacher_docs: "Teacher Docs", payments: "Payments (View Only)", live_classes: "Live Classes",
  messages: "Messages", banners: "Banners", noticeboard: "Noticeboard",
  contact_messages: "Contact Messages", support_tickets: "Support Tickets",
  send_email: "Send Email", referrals: "Referrals", login_activity: "Login Activity",
  settings: "Settings",
};

const CoAdminDashboard = () => {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [permissions, setPermissions] = useState<Record<string, { can_access: boolean; can_edit: boolean }>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) fetchPermissions();
  }, [user]);

  const fetchPermissions = async () => {
    const { data } = await supabase.from("co_admin_permissions").select("*").eq("user_id", user!.id);
    const perms: Record<string, { can_access: boolean; can_edit: boolean }> = {};
    (data || []).forEach(p => {
      perms[p.section_key] = { can_access: p.can_access, can_edit: p.can_edit };
    });
    setPermissions(perms);
    setLoading(false);
  };

  const handleNavigate = (sectionKey: string) => {
    const perm = permissions[sectionKey];
    if (!perm?.can_access && sectionKey !== "support_tickets") {
      toast({ title: "Access Denied", description: "You need admin permission to access this section.", variant: "destructive" });
      return;
    }
    navigate(SECTION_ROUTES[sectionKey] || "/coadmin");
  };

  if (loading) {
    return (
      <DashboardLayout role="admin" userName={profile?.full_name || "Co-Admin"} userSubtitle="Co-Admin">
        <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin" /></div>
      </DashboardLayout>
    );
  }

  const accessibleSections = Object.keys(SECTION_LABELS).filter(k => k === "support_tickets" || permissions[k]?.can_access);
  const restrictedSections = Object.keys(SECTION_LABELS).filter(k => k !== "support_tickets" && !permissions[k]?.can_access);

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Co-Admin"} userSubtitle="Co-Admin Panel">
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-bold flex items-center gap-2">
            <Shield className="w-6 h-6" /> Co-Admin Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">You have access to {accessibleSections.length} sections</p>
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-3">Accessible Sections</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {accessibleSections.map(key => (
              <Card key={key} className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => handleNavigate(key)}>
                <CardContent className="p-4 text-center">
                  <p className="font-medium text-sm">{SECTION_LABELS[key]}</p>
                  {permissions[key]?.can_edit && <Badge variant="outline" className="mt-1 text-xs">Edit</Badge>}
                  {key === "payments" && <Badge variant="secondary" className="mt-1 text-xs">View Only</Badge>}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {restrictedSections.length > 0 && (
          <div>
            <h2 className="text-lg font-semibold mb-3 text-muted-foreground">Restricted Sections</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {restrictedSections.map(key => (
                <Card key={key} className="opacity-50 cursor-not-allowed">
                  <CardContent className="p-4 text-center">
                    <Lock className="w-4 h-4 mx-auto mb-1 text-muted-foreground" />
                    <p className="font-medium text-sm text-muted-foreground">{SECTION_LABELS[key]}</p>
                    <p className="text-xs text-muted-foreground">Permission Required</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default CoAdminDashboard;
