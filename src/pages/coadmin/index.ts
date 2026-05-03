import CoAdminPageWrapper from "@/components/coadmin/CoAdminPageWrapper";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

// Generic co-admin page that renders admin page content inside the co-admin wrapper
// Each page imports the admin page's inner logic

export { default as CoAdminStudents } from "./sections/CoAdminStudents";
export { default as CoAdminCourses } from "./sections/CoAdminCourses";
export { default as CoAdminTeachers } from "./sections/CoAdminTeachers";
export { default as CoAdminExams } from "./sections/CoAdminExams";
export { default as CoAdminPerformance } from "./sections/CoAdminPerformance";
export { default as CoAdminCertificates } from "./sections/CoAdminCertificates";
export { default as CoAdminCertTemplates } from "./sections/CoAdminCertTemplates";
export { default as CoAdminIDCardTemplates } from "./sections/CoAdminIDCardTemplates";
export { default as CoAdminTeacherDocs } from "./sections/CoAdminTeacherDocs";
export { default as CoAdminPayments } from "./sections/CoAdminPayments";
export { default as CoAdminLiveClasses } from "./sections/CoAdminLiveClasses";
export { default as CoAdminMessages } from "./sections/CoAdminMessages";
export { default as CoAdminBanners } from "./sections/CoAdminBanners";
export { default as CoAdminNoticeboard } from "./sections/CoAdminNoticeboard";
export { default as CoAdminContactSubmissions } from "./sections/CoAdminContactSubmissions";
export { default as CoAdminSupportTickets } from "./sections/CoAdminSupportTickets";
export { default as CoAdminReferrals } from "./sections/CoAdminReferrals";
export { default as CoAdminLoginActivity } from "./sections/CoAdminLoginActivity";
export { default as CoAdminSettings } from "./sections/CoAdminSettings";
