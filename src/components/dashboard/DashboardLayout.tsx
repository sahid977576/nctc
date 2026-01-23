import { ReactNode, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PushNotificationToggle } from "@/components/notifications/PushNotificationToggle";
import IncomingCallNotification from "@/components/chat/IncomingCallNotification";
import { 
  GraduationCap, 
  LayoutDashboard, 
  Users, 
  BookOpen, 
  CreditCard, 
  Settings, 
  LogOut,
  Menu,
  X,
  ChevronDown,
  Bell,
  FileText,
  Award,
  ClipboardList,
  UserCircle,
  BarChart3,
  TrendingUp,
  Layers,
  Receipt,
  ImageIcon,
  Video,
  MessageSquare,
  Brain,
  Mail
} from "lucide-react";
import { cn } from "@/lib/utils";

interface DashboardLayoutProps {
  children: ReactNode;
  role: "admin" | "teacher" | "student";
  userName: string;
  userSubtitle?: string;
}

const navigationItems = {
  admin: [
    { icon: LayoutDashboard, label: "Dashboard", href: "/admin" },
    { icon: Users, label: "Students", href: "/admin/students" },
    { icon: BookOpen, label: "Courses", href: "/admin/courses" },
    { icon: UserCircle, label: "Teachers", href: "/admin/teachers" },
    { icon: BarChart3, label: "Performance", href: "/admin/student-performance" },
    { icon: Award, label: "Certificates", href: "/admin/certificates" },
    { icon: FileText, label: "Cert. Templates", href: "/admin/certificates/templates" },
    { icon: CreditCard, label: "ID Card Templates", href: "/admin/id-cards/templates" },
    { icon: CreditCard, label: "Payments", href: "/admin/payments" },
    { icon: Video, label: "Live Classes", href: "/admin/live-classes" },
    { icon: ImageIcon, label: "Banners", href: "/admin/banners" },
    { icon: Bell, label: "Noticeboard", href: "/admin/noticeboard" },
    { icon: Mail, label: "Contact Messages", href: "/admin/contact-submissions" },
    { icon: ImageIcon, label: "Avatars", href: "/admin/avatars" },
    { icon: Settings, label: "Settings", href: "/admin/settings" },
  ],
  teacher: [
    { icon: LayoutDashboard, label: "Dashboard", href: "/teacher" },
    { icon: BookOpen, label: "My Courses", href: "/teacher/courses" },
    { icon: Layers, label: "Modules", href: "/teacher/modules" },
    { icon: ClipboardList, label: "Exams", href: "/teacher/exams" },
    { icon: Award, label: "Certificates", href: "/teacher/certificates" },
    { icon: Video, label: "Live Classes", href: "/teacher/live-classes" },
    { icon: MessageSquare, label: "Messages", href: "/teacher/messages" },
    { icon: Users, label: "Students", href: "/teacher/students" },
    { icon: UserCircle, label: "Profile", href: "/teacher/profile" },
  ],
  student: [
    { icon: LayoutDashboard, label: "Dashboard", href: "/student" },
    { icon: BookOpen, label: "My Courses", href: "/student/courses" },
    { icon: TrendingUp, label: "Progress", href: "/student/progress" },
    { icon: Brain, label: "AI Analytics", href: "/student/analytics" },
    { icon: Brain, label: "Study Plan", href: "/student/study-plan" },
    { icon: ClipboardList, label: "Exams", href: "/student/exams" },
    { icon: BarChart3, label: "Results", href: "/student/results" },
    { icon: Video, label: "Live Classes", href: "/student/live-classes" },
    { icon: MessageSquare, label: "Messages", href: "/student/messages" },
    { icon: Award, label: "Certificates", href: "/student/certificates" },
    { icon: CreditCard, label: "Payments", href: "/student/payments" },
    { icon: Receipt, label: "Payment History", href: "/student/payment-history" },
    { icon: UserCircle, label: "Profile", href: "/student/profile" },
  ],
};

const themeClasses = {
  admin: {
    sidebar: "bg-admin-bg",
    sidebarText: "text-primary-foreground",
    sidebarHover: "hover:bg-admin-surface",
    sidebarActive: "bg-admin-surface text-admin-accent",
    header: "bg-card border-border",
    accent: "bg-admin-accent",
  },
  teacher: {
    sidebar: "bg-teacher-primary",
    sidebarText: "text-primary-foreground",
    sidebarHover: "hover:bg-teacher-secondary",
    sidebarActive: "bg-teacher-secondary text-primary-foreground",
    header: "bg-card border-border",
    accent: "bg-teacher-accent",
  },
  student: {
    sidebar: "bg-gradient-to-b from-student-primary to-student-secondary",
    sidebarText: "text-primary-foreground",
    sidebarHover: "hover:bg-white/10",
    sidebarActive: "bg-white/20 text-primary-foreground",
    header: "bg-card border-border",
    accent: "bg-student-accent",
  },
};

const DashboardLayout = ({ children, role, userName, userSubtitle }: DashboardLayoutProps) => {
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const theme = themeClasses[role];
  const navItems = navigationItems[role];

  return (
    <div className="min-h-screen flex bg-background">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-foreground/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside 
        className={cn(
          "fixed lg:sticky top-0 left-0 z-50 h-screen w-64 flex flex-col transition-transform duration-300",
          theme.sidebar,
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* Logo */}
        <div className="p-4 border-b border-white/10">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
              <GraduationCap className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <span className={cn("font-display font-bold text-lg", theme.sidebarText)}>
                NCTC
              </span>
              <p className="text-xs text-white/60 capitalize">{role} Panel</p>
            </div>
          </Link>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = location.pathname === item.href;
            return (
              <Link
                key={item.href}
                to={item.href}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200",
                  theme.sidebarText,
                  theme.sidebarHover,
                  isActive && theme.sidebarActive
                )}
              >
                <item.icon className="w-5 h-5" />
                <span className="font-medium">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Section */}
        <div className="p-4 border-t border-white/10">
          <div className="flex items-center gap-3 mb-4">
            <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center font-bold", theme.accent)}>
              {userName.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className={cn("font-medium truncate", theme.sidebarText)}>{userName}</p>
              {userSubtitle && (
                <p className="text-xs text-white/60 truncate">{userSubtitle}</p>
              )}
            </div>
            <ChevronDown className="w-4 h-4 text-white/60" />
          </div>
          <Button 
            variant="ghost" 
            className={cn("w-full justify-start", theme.sidebarText, theme.sidebarHover)}
            asChild
          >
            <Link to="/login">
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Link>
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-h-screen">
        {/* Header */}
        <header className={cn("sticky top-0 z-30 h-16 border-b flex items-center justify-between px-4 lg:px-6", theme.header)}>
          <button
            className="lg:hidden p-2 rounded-lg hover:bg-accent transition-colors"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            {sidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>

          <div className="hidden lg:block">
            <h1 className="font-display font-bold text-xl capitalize">
              {role} Dashboard
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <PushNotificationToggle />
            <Popover>
              <PopoverTrigger asChild>
                <button className="relative p-2 rounded-lg hover:bg-accent transition-colors">
                  <Bell className="w-5 h-5" />
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-destructive" />
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 p-0">
                <div className="p-4 border-b">
                  <h3 className="font-semibold">Notifications</h3>
                  <p className="text-sm text-muted-foreground">Stay updated with latest activities</p>
                </div>
                <ScrollArea className="h-72">
                  <div className="p-4 space-y-3">
                    <div className="p-3 rounded-lg bg-muted/50 hover:bg-muted cursor-pointer transition-colors">
                      <p className="text-sm font-medium">Welcome to NCTC!</p>
                      <p className="text-xs text-muted-foreground mt-1">Your account is now active</p>
                      <p className="text-xs text-muted-foreground mt-2">Just now</p>
                    </div>
                    <div className="p-3 rounded-lg hover:bg-muted cursor-pointer transition-colors">
                      <p className="text-sm font-medium">New Course Available</p>
                      <p className="text-xs text-muted-foreground mt-1">Check out our latest course offerings</p>
                      <p className="text-xs text-muted-foreground mt-2">1 hour ago</p>
                    </div>
                    <div className="p-3 rounded-lg hover:bg-muted cursor-pointer transition-colors">
                      <p className="text-sm font-medium">System Update</p>
                      <p className="text-xs text-muted-foreground mt-1">New features have been added</p>
                      <p className="text-xs text-muted-foreground mt-2">2 hours ago</p>
                    </div>
                  </div>
                </ScrollArea>
                <div className="p-3 border-t">
                  <Button variant="ghost" className="w-full text-sm">View all notifications</Button>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 lg:p-6 overflow-auto">
          {children}
        </main>
      </div>

      {/* Global Incoming Call Listener */}
      <IncomingCallNotification />
    </div>
  );
};

export default DashboardLayout;
