import { useState, useEffect, ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { LayoutOverrideContext } from "@/contexts/LayoutOverrideContext";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Loader2 } from "lucide-react";
import {
  LayoutDashboard, Users, BookOpen, UserCircle, ClipboardList,
  BarChart3, Award, FileText, CreditCard, Video, MessageSquare,
  ImageIcon, Bell, Mail, Monitor, Settings
} from "lucide-react";

const ALL_COADMIN_NAV_ITEMS: { sectionKey: string; icon: any; label: string; href: string }[] = [
  { sectionKey: "dashboard", icon: LayoutDashboard, label: "Dashboard", href: "/coadmin" },
  { sectionKey: "students", icon: Users, label: "Students", href: "/coadmin/students" },
  { sectionKey: "courses", icon: BookOpen, label: "Courses", href: "/coadmin/courses" },
  { sectionKey: "teachers", icon: UserCircle, label: "Teachers", href: "/coadmin/teachers" },
  { sectionKey: "exams", icon: ClipboardList, label: "Exams", href: "/coadmin/exams" },
  { sectionKey: "performance", icon: BarChart3, label: "Performance", href: "/coadmin/student-performance" },
  { sectionKey: "certificates", icon: Award, label: "Certificates", href: "/coadmin/certificates" },
  { sectionKey: "cert_templates", icon: FileText, label: "Cert. Templates", href: "/coadmin/certificates/templates" },
  { sectionKey: "id_card_templates", icon: CreditCard, label: "ID Card Templates", href: "/coadmin/id-cards/templates" },
  { sectionKey: "teacher_docs", icon: FileText, label: "Teacher Docs", href: "/coadmin/teacher-documents" },
  { sectionKey: "payments", icon: CreditCard, label: "Payments", href: "/coadmin/payments" },
  { sectionKey: "live_classes", icon: Video, label: "Live Classes", href: "/coadmin/live-classes" },
  { sectionKey: "messages", icon: MessageSquare, label: "Messages", href: "/coadmin/messages" },
  { sectionKey: "banners", icon: ImageIcon, label: "Banners", href: "/coadmin/banners" },
  { sectionKey: "noticeboard", icon: Bell, label: "Noticeboard", href: "/coadmin/noticeboard" },
  { sectionKey: "contact_messages", icon: Mail, label: "Contact Messages", href: "/coadmin/contact-submissions" },
  { sectionKey: "support_tickets", icon: MessageSquare, label: "Support Tickets", href: "/coadmin/support-tickets" },
  { sectionKey: "send_email", icon: Mail, label: "Send Email", href: "/coadmin/send-email" },
  { sectionKey: "referrals", icon: Users, label: "Referrals", href: "/coadmin/referrals" },
  { sectionKey: "login_activity", icon: Monitor, label: "Login Activity", href: "/coadmin/login-activity" },
  { sectionKey: "settings", icon: Settings, label: "Settings", href: "/coadmin/settings" },
];

interface CoAdminPageWrapperProps {
  children: ReactNode;
  sectionKey: string;
}

const CoAdminPageWrapper = ({ children, sectionKey }: CoAdminPageWrapperProps) => {
  const { user, profile, role, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [permissions, setPermissions] = useState<Record<string, { can_access: boolean; can_edit: boolean }>>({});
  const [permLoading, setPermLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user || role !== "co_admin") {
      navigate("/login");
      return;
    }
    const fetchPerms = async () => {
      const { data } = await supabase.from("co_admin_permissions").select("*").eq("user_id", user.id);
      const perms: Record<string, { can_access: boolean; can_edit: boolean }> = {};
      (data || []).forEach((p: any) => {
        perms[p.section_key] = { can_access: p.can_access, can_edit: p.can_edit };
      });
      setPermissions(perms);
      setPermLoading(false);
    };
    fetchPerms();
  }, [user, role, authLoading]);

  if (authLoading || permLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // Check access (support_tickets always accessible)
  const hasAccess = sectionKey === "support_tickets" || permissions[sectionKey]?.can_access;
  if (!hasAccess) {
    // Find first accessible section to redirect to
    const firstAccessible = ALL_COADMIN_NAV_ITEMS.find(
      item => item.sectionKey === "support_tickets" || permissions[item.sectionKey]?.can_access
    );
    navigate(firstAccessible?.href || "/coadmin");
    return null;
  }

  // Build filtered nav - only show permitted sections
  const filteredNavItems = ALL_COADMIN_NAV_ITEMS.filter(item => {
    if (item.sectionKey === "support_tickets") return true;
    return permissions[item.sectionKey]?.can_access;
  });

  return (
    <DashboardLayout
      role="admin"
      userName={profile?.full_name || "Co-Admin"}
      userSubtitle={profile?.username || ""}
      panelLabel="Co-Admin Panel"
      customNavItems={filteredNavItems}
    >
      {/* Provide override context so nested admin components' DashboardLayout renders only children */}
      <LayoutOverrideContext.Provider value={{ isOverridden: true }}>
        {children}
      </LayoutOverrideContext.Provider>
    </DashboardLayout>
  );
};

export default CoAdminPageWrapper;
