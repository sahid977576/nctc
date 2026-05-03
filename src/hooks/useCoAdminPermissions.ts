import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

// Maps admin nav hrefs to co_admin_permissions section_keys
const HREF_TO_SECTION: Record<string, string> = {
  "/admin": "dashboard",
  "/admin/students": "students",
  "/admin/courses": "courses",
  "/admin/teachers": "teachers",
  "/admin/exams": "exams",
  "/admin/student-performance": "performance",
  "/admin/certificates": "certificates",
  "/admin/certificates/templates": "cert_templates",
  "/admin/id-cards/templates": "id_card_templates",
  "/admin/teacher-documents": "teacher_docs",
  "/admin/my-documents": "teacher_docs",
  "/admin/payments": "payments",
  "/admin/live-classes": "live_classes",
  "/admin/messages": "messages",
  "/admin/banners": "banners",
  "/admin/noticeboard": "noticeboard",
  "/admin/contact-submissions": "contact_messages",
  "/admin/support-tickets": "support_tickets",
  "/admin/send-email": "send_email",
  "/admin/referrals": "referrals",
  "/admin/login-activity": "login_activity",
  "/admin/avatars": "settings",
  "/admin/footer-settings": "settings",
  "/admin/co-admins": "_admin_only",
  "/admin/settings": "settings",
};

export interface CoAdminPermissions {
  [sectionKey: string]: { can_access: boolean; can_edit: boolean };
}

export const useCoAdminPermissions = () => {
  const { user, role } = useAuth();
  const [permissions, setPermissions] = useState<CoAdminPermissions>({});
  const [loading, setLoading] = useState(true);
  const isCoAdmin = role === "co_admin";

  useEffect(() => {
    if (!user || !isCoAdmin) {
      setLoading(false);
      return;
    }
    const fetch = async () => {
      const { data } = await supabase
        .from("co_admin_permissions")
        .select("*")
        .eq("user_id", user.id);
      const perms: CoAdminPermissions = {};
      (data || []).forEach((p: any) => {
        perms[p.section_key] = { can_access: p.can_access, can_edit: p.can_edit };
      });
      setPermissions(perms);
      setLoading(false);
    };
    fetch();
  }, [user, isCoAdmin]);

  const canAccessHref = (href: string): boolean => {
    if (!isCoAdmin) return true; // admins see everything
    const sectionKey = HREF_TO_SECTION[href];
    if (!sectionKey) return true;
    if (sectionKey === "_admin_only") return false;
    if (sectionKey === "support_tickets") return true; // always accessible
    return permissions[sectionKey]?.can_access ?? false;
  };

  const canEditSection = (sectionKey: string): boolean => {
    if (!isCoAdmin) return true;
    return permissions[sectionKey]?.can_edit ?? false;
  };

  return { permissions, loading, isCoAdmin, canAccessHref, canEditSection };
};
