import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import Index from "./pages/Index";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import ProfileSetup from "./pages/ProfileSetup";
// Admin pages
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminStudents from "./pages/admin/AdminStudents";
import AdminCourses from "./pages/admin/AdminCourses";
import AdminTeachers from "./pages/admin/AdminTeachers";
import AdminExams from "./pages/admin/AdminExams";
import AdminCertificates from "./pages/admin/AdminCertificates";
import AdminCertificateTemplates from "./pages/admin/AdminCertificateTemplates";
import AdminIDCardTemplates from "./pages/admin/AdminIDCardTemplates";
import AdminPayments from "./pages/admin/AdminPayments";
import AdminPaymentSettings from "./pages/admin/AdminPaymentSettings";
import AdminSettings from "./pages/admin/AdminSettings";
import AdminAvatars from "./pages/admin/AdminAvatars";
import AdminLiveClasses from "./pages/admin/AdminLiveClasses";
import AdminContactSubmissions from "./pages/admin/AdminContactSubmissions";
import LiveClassAttendance from "./pages/admin/LiveClassAttendance";
import AdminStudentPerformance from "./pages/admin/AdminStudentPerformance";
import AdminBanners from "./pages/admin/AdminBanners";
import AdminNoticeboard from "./pages/admin/AdminNoticeboard";
import AdminMessages from "./pages/admin/AdminMessages";
import AdminTeacherDocuments from "./pages/admin/AdminTeacherDocuments";
import AdminMyDocuments from "./pages/admin/AdminMyDocuments";
import AdminSupportTickets from "./pages/admin/AdminSupportTickets";
import AdminSendEmail from "./pages/admin/AdminSendEmail";
// Student pages
import StudentDashboard from "./pages/student/StudentDashboard";
import StudentCourses from "./pages/student/StudentCourses";
import StudentCourseDetail from "./pages/student/StudentCourseDetail";
import StudentPayments from "./pages/student/StudentPayments";
import StudentProfile from "./pages/student/StudentProfile";
import StudentExams from "./pages/student/StudentExams";
import StudentResults from "./pages/student/StudentResults";
import StudentCertificates from "./pages/student/StudentCertificates";
import StudentProgress from "./pages/student/StudentProgress";
import StudentLessonViewer from "./pages/student/StudentLessonViewer";
import StudentPaymentHistory from "./pages/student/StudentPaymentHistory";
import StudentLiveClasses from "./pages/student/StudentLiveClasses";
import StudentAttendance from "./pages/student/StudentAttendance";
import StudentMessages from "./pages/student/StudentMessages";
import StudentAnalytics from "./pages/student/StudentAnalytics";
import StudentStudyPlan from "./pages/student/StudentStudyPlan";
// Teacher pages
import TeacherDashboard from "./pages/teacher/TeacherDashboard";
import TeacherCourses from "./pages/teacher/TeacherCourses";
import TeacherCourseDetail from "./pages/teacher/TeacherCourseDetail";
import TeacherStudents from "./pages/teacher/TeacherStudents";
import TeacherProfile from "./pages/teacher/TeacherProfile";
import TeacherExams from "./pages/teacher/TeacherExams";
import TeacherExamQuestions from "./pages/teacher/TeacherExamQuestions";
import TeacherExamSubmissions from "./pages/teacher/TeacherExamSubmissions";
import TeacherCertificates from "./pages/teacher/TeacherCertificates";
import TeacherModules from "./pages/teacher/TeacherModules";
import TeacherLiveClasses from "./pages/teacher/TeacherLiveClasses";
import TeacherMessages from "./pages/teacher/TeacherMessages";
import TeacherDocuments from "./pages/teacher/TeacherDocuments";
import VerifyCertificate from "./pages/VerifyCertificate";
import VerifyMarksheet from "./pages/VerifyMarksheet";
import VerifyStudent from "./pages/VerifyStudent";
import VerifyTeacher from "./pages/VerifyTeacher";
import VerifyAdmin from "./pages/VerifyAdmin";
import Verify from "./pages/Verify";
import Courses from "./pages/Courses";
import About from "./pages/About";
import Contact from "./pages/Contact";
import Privecy from "./pages/privecy";
import Term from "./pages/term";
import Refund from "./pages/refund";
import Cancelletion from "./pages/cancelletion";
import TicketStatus from "./pages/TicketStatus";
import PublicResults from "./pages/PublicResults";
import StudentReferrals from "./pages/student/StudentReferrals";
import TeacherReferrals from "./pages/teacher/TeacherReferrals";
import AdminReferrals from "./pages/admin/AdminReferrals";
import AdminLoginActivity from "./pages/admin/AdminLoginActivity";
import AdminCoAdmins from "./pages/admin/AdminCoAdmins";
import TeacherSendEmail from "./pages/teacher/TeacherSendEmail";
import NotFound from "./pages/NotFound";
// Co-Admin pages
import CoAdminDashboard from "./pages/coadmin/CoAdminDashboard";
import CoAdminSendEmail from "./pages/coadmin/CoAdminSendEmail";
import CoAdminStudents from "./pages/coadmin/sections/CoAdminStudents";
import CoAdminCourses from "./pages/coadmin/sections/CoAdminCourses";
import CoAdminTeachers from "./pages/coadmin/sections/CoAdminTeachers";
import CoAdminExams from "./pages/coadmin/sections/CoAdminExams";
import CoAdminPerformance from "./pages/coadmin/sections/CoAdminPerformance";
import CoAdminCertificates from "./pages/coadmin/sections/CoAdminCertificates";
import CoAdminCertTemplates from "./pages/coadmin/sections/CoAdminCertTemplates";
import CoAdminIDCardTemplates from "./pages/coadmin/sections/CoAdminIDCardTemplates";
import CoAdminTeacherDocs from "./pages/coadmin/sections/CoAdminTeacherDocs";
import CoAdminPayments from "./pages/coadmin/sections/CoAdminPayments";
import CoAdminLiveClasses from "./pages/coadmin/sections/CoAdminLiveClasses";
import CoAdminMessages from "./pages/coadmin/sections/CoAdminMessages";
import CoAdminBanners from "./pages/coadmin/sections/CoAdminBanners";
import CoAdminNoticeboard from "./pages/coadmin/sections/CoAdminNoticeboard";
import CoAdminContactSubmissions from "./pages/coadmin/sections/CoAdminContactSubmissions";
import CoAdminSupportTickets from "./pages/coadmin/sections/CoAdminSupportTickets";
import CoAdminReferrals from "./pages/coadmin/sections/CoAdminReferrals";
import CoAdminLoginActivity from "./pages/coadmin/sections/CoAdminLoginActivity";
import CoAdminSettings from "./pages/coadmin/sections/CoAdminSettings";
import AdminFooterSettings from "./pages/admin/AdminFooterSettings";
import AdminPromoSubscribers from "./pages/admin/AdminPromoSubscribers";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuthProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/profile-setup" element={<ProfileSetup />} />
            <Route path="/verify" element={<Verify />} />
            <Route path="/verify-certificate" element={<VerifyCertificate />} />
            <Route path="/verify-marksheet" element={<VerifyMarksheet />} />
            <Route path="/verify-student" element={<VerifyStudent />} />
            <Route path="/verify-teacher" element={<VerifyTeacher />} />
            <Route path="/verify-admin" element={<VerifyAdmin />} />
            {/* Public pages */}
            <Route path="/courses" element={<Courses />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/privecy" element={<Privecy />} />
            <Route path="/term" element={<Term />} />
            <Route path="/refund" element={<Refund />} />
            <Route path="/cancelletion" element={<Cancelletion />} />
            <Route path="/ticket-status" element={<TicketStatus />} />
            <Route path="/results" element={<PublicResults />} />
            {/* Admin Routes */}
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/students" element={<AdminStudents />} />
            <Route path="/admin/courses" element={<AdminCourses />} />
            <Route path="/admin/teachers" element={<AdminTeachers />} />
            <Route path="/admin/exams" element={<AdminExams />} />
            <Route path="/admin/certificates" element={<AdminCertificates />} />
            <Route path="/admin/certificates/templates" element={<AdminCertificateTemplates />} />
            <Route path="/admin/id-cards/templates" element={<AdminIDCardTemplates />} />
            <Route path="/admin/payments" element={<AdminPayments />} />
            <Route path="/admin/payments/settings" element={<AdminPaymentSettings />} />
            <Route path="/admin/avatars" element={<AdminAvatars />} />
            <Route path="/admin/settings" element={<AdminSettings />} />
            <Route path="/admin/live-classes" element={<AdminLiveClasses />} />
            <Route path="/admin/live-classes/attendance" element={<LiveClassAttendance />} />
            <Route path="/admin/contact-submissions" element={<AdminContactSubmissions />} />
            <Route path="/admin/student-performance" element={<AdminStudentPerformance />} />
            <Route path="/admin/banners" element={<AdminBanners />} />
            <Route path="/admin/noticeboard" element={<AdminNoticeboard />} />
            <Route path="/admin/messages" element={<AdminMessages />} />
            <Route path="/admin/teacher-documents" element={<AdminTeacherDocuments />} />
            <Route path="/admin/my-documents" element={<AdminMyDocuments />} />
            <Route path="/admin/support-tickets" element={<AdminSupportTickets />} />
            <Route path="/admin/send-email" element={<AdminSendEmail />} />
            <Route path="/admin/referrals" element={<AdminReferrals />} />
            <Route path="/admin/login-activity" element={<AdminLoginActivity />} />
            <Route path="/admin/co-admins" element={<AdminCoAdmins />} />
            <Route path="/admin/footer-settings" element={<AdminFooterSettings />} />
            <Route path="/admin/promo-subscribers" element={<AdminPromoSubscribers />} />
            {/* Co-Admin Routes */}
            <Route path="/coadmin" element={<CoAdminDashboard />} />
            <Route path="/coadmin/students" element={<CoAdminStudents />} />
            <Route path="/coadmin/courses" element={<CoAdminCourses />} />
            <Route path="/coadmin/teachers" element={<CoAdminTeachers />} />
            <Route path="/coadmin/exams" element={<CoAdminExams />} />
            <Route path="/coadmin/student-performance" element={<CoAdminPerformance />} />
            <Route path="/coadmin/certificates" element={<CoAdminCertificates />} />
            <Route path="/coadmin/certificates/templates" element={<CoAdminCertTemplates />} />
            <Route path="/coadmin/id-cards/templates" element={<CoAdminIDCardTemplates />} />
            <Route path="/coadmin/teacher-documents" element={<CoAdminTeacherDocs />} />
            <Route path="/coadmin/payments" element={<CoAdminPayments />} />
            <Route path="/coadmin/live-classes" element={<CoAdminLiveClasses />} />
            <Route path="/coadmin/messages" element={<CoAdminMessages />} />
            <Route path="/coadmin/banners" element={<CoAdminBanners />} />
            <Route path="/coadmin/noticeboard" element={<CoAdminNoticeboard />} />
            <Route path="/coadmin/contact-submissions" element={<CoAdminContactSubmissions />} />
            <Route path="/coadmin/support-tickets" element={<CoAdminSupportTickets />} />
            <Route path="/coadmin/send-email" element={<CoAdminSendEmail />} />
            <Route path="/coadmin/referrals" element={<CoAdminReferrals />} />
            <Route path="/coadmin/login-activity" element={<CoAdminLoginActivity />} />
            <Route path="/coadmin/settings" element={<CoAdminSettings />} />
            {/* Student Routes */}
            <Route path="/student" element={<StudentDashboard />} />
            <Route path="/student/courses" element={<StudentCourses />} />
            <Route path="/student/courses/:courseId" element={<StudentCourseDetail />} />
            <Route path="/student/payments" element={<StudentPayments />} />
            <Route path="/student/profile" element={<StudentProfile />} />
            <Route path="/student/exams" element={<StudentExams />} />
            <Route path="/student/results" element={<StudentResults />} />
            <Route path="/student/certificates" element={<StudentCertificates />} />
            <Route path="/student/progress" element={<StudentProgress />} />
            <Route path="/student/courses/:courseId/lessons/:lessonId" element={<StudentLessonViewer />} />
            <Route path="/student/courses/:courseId/lessons" element={<StudentLessonViewer />} />
            <Route path="/student/payment-history" element={<StudentPaymentHistory />} />
            <Route path="/student/live-classes" element={<StudentLiveClasses />} />
            <Route path="/student/attendance" element={<StudentAttendance />} />
            <Route path="/student/messages" element={<StudentMessages />} />
            <Route path="/student/analytics" element={<StudentAnalytics />} />
            <Route path="/student/study-plan" element={<StudentStudyPlan />} />
            <Route path="/student/referrals" element={<StudentReferrals />} />
            {/* Teacher Routes */}
            <Route path="/teacher" element={<TeacherDashboard />} />
            <Route path="/teacher/courses" element={<TeacherCourses />} />
            <Route path="/teacher/courses/:courseId" element={<TeacherCourseDetail />} />
            <Route path="/teacher/courses/:courseId/lessons/:lessonId" element={<StudentLessonViewer />} />
            <Route path="/teacher/students" element={<TeacherStudents />} />
            <Route path="/teacher/profile" element={<TeacherProfile />} />
            <Route path="/teacher/exams" element={<TeacherExams />} />
            <Route path="/teacher/exams/:examId/questions" element={<TeacherExamQuestions />} />
            <Route path="/teacher/exams/:examId/submissions" element={<TeacherExamSubmissions />} />
            <Route path="/teacher/certificates" element={<TeacherCertificates />} />
            <Route path="/teacher/modules" element={<TeacherModules />} />
            <Route path="/teacher/live-classes" element={<TeacherLiveClasses />} />
            <Route path="/teacher/live-classes/attendance" element={<LiveClassAttendance />} />
            <Route path="/teacher/messages" element={<TeacherMessages />} />
            <Route path="/teacher/documents" element={<TeacherDocuments />} />
            <Route path="/teacher/referrals" element={<TeacherReferrals />} />
            <Route path="/teacher/send-email" element={<TeacherSendEmail />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
