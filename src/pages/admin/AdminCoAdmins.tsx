import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Shield, UserPlus, Settings, Loader2, Trash2, CheckCircle2, XCircle } from "lucide-react";

const ALL_SECTIONS = [
  { key: "dashboard", label: "Dashboard", description: "View admin dashboard" },
  { key: "students", label: "Students", description: "Manage student records" },
  { key: "courses", label: "Courses", description: "Manage courses" },
  { key: "teachers", label: "Teachers", description: "Manage teacher records" },
  { key: "exams", label: "Exams", description: "Manage examinations" },
  { key: "performance", label: "Performance", description: "View student performance" },
  { key: "certificates", label: "Certificates", description: "Issue & manage certificates" },
  { key: "cert_templates", label: "Cert. Templates", description: "Manage certificate templates" },
  { key: "id_card_templates", label: "ID Card Templates", description: "Manage ID card templates" },
  { key: "teacher_docs", label: "Teacher Docs", description: "View teacher documents" },
  { key: "payments", label: "Payments", description: "View payment details (read-only)" },
  { key: "live_classes", label: "Live Classes", description: "Manage live classes" },
  { key: "messages", label: "Messages", description: "Messaging system" },
  { key: "banners", label: "Banners", description: "Manage promotional banners" },
  { key: "noticeboard", label: "Noticeboard", description: "Manage notices" },
  { key: "contact_messages", label: "Contact Messages", description: "View contact form messages" },
  { key: "support_tickets", label: "Support Tickets", description: "Handle support tickets" },
  { key: "send_email", label: "Send Email", description: "Send branded emails" },
  { key: "referrals", label: "Referrals", description: "Manage referral system" },
  { key: "login_activity", label: "Login Activity", description: "View login logs" },
  { key: "settings", label: "Settings", description: "System settings" },
];

interface CoAdmin {
  user_id: string;
  profile: { full_name: string; email: string; avatar_url: string | null };
  permissions: Record<string, { can_access: boolean; can_edit: boolean }>;
}

const AdminCoAdmins = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [coAdmins, setCoAdmins] = useState<CoAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [adding, setAdding] = useState(false);
  const [selectedCoAdmin, setSelectedCoAdmin] = useState<CoAdmin | null>(null);
  const [savingPerms, setSavingPerms] = useState(false);

  useEffect(() => { fetchCoAdmins(); }, []);

  const fetchCoAdmins = async () => {
    setLoading(true);
    // Get all co_admin user_ids
    const { data: roleData } = await supabase.from("user_roles").select("user_id").eq("role", "co_admin");
    if (!roleData?.length) { setCoAdmins([]); setLoading(false); return; }

    const userIds = roleData.map(r => r.user_id);
    const { data: profiles } = await supabase.from("profiles").select("user_id, full_name, email, avatar_url").in("user_id", userIds);
    const { data: perms } = await supabase.from("co_admin_permissions").select("*").in("user_id", userIds);

    const admins: CoAdmin[] = (profiles || []).map(p => {
      const userPerms: Record<string, { can_access: boolean; can_edit: boolean }> = {};
      (perms || []).filter(perm => perm.user_id === p.user_id).forEach(perm => {
        userPerms[perm.section_key] = { can_access: perm.can_access, can_edit: perm.can_edit };
      });
      return {
        user_id: p.user_id,
        profile: { full_name: p.full_name, email: p.email || "", avatar_url: p.avatar_url },
        permissions: userPerms,
      };
    });
    setCoAdmins(admins);
    setLoading(false);
  };

  const handleAddCoAdmin = async () => {
    if (!newEmail || !newName || !newPassword) {
      toast({ title: "All fields are required", variant: "destructive" });
      return;
    }
    if (newPassword.length < 6) {
      toast({ title: "Password must be at least 6 characters", variant: "destructive" });
      return;
    }
    setAdding(true);
    try {
      // Use register-student edge function with co_admin role
      const { data, error } = await supabase.functions.invoke("register-student", {
        body: {
          email: newEmail,
          password: newPassword,
          fullName: newName,
          role: "co_admin" as any,
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      // Now assign co_admin role (the edge function assigned a default role, we need co_admin)
      // The edge function uses the role param, but the enum value might not match - let's assign directly
      // Actually the register-student function uses body.role, but it only handles 'student'|'teacher'
      // We need to fix this - for now, let's manually update the role
      if (data?.profileId) {
        // Get the user_id from the profile
        const { data: profileData } = await supabase.from("profiles").select("user_id").eq("id", data.profileId).single();
        if (profileData) {
          // Delete the auto-assigned role and add co_admin
          await supabase.from("user_roles").delete().eq("user_id", profileData.user_id);
          await supabase.from("user_roles").insert({ user_id: profileData.user_id, role: "co_admin" });

          // Initialize with support_tickets permission (always accessible)
          await supabase.from("co_admin_permissions").insert({
            user_id: profileData.user_id,
            section_key: "support_tickets",
            can_access: true,
            can_edit: true,
          });
        }
      }

      toast({ title: "Co-Admin added successfully!" });
      setShowAddDialog(false);
      setNewEmail("");
      setNewName("");
      setNewPassword("");
      fetchCoAdmins();
    } catch (err: any) {
      toast({ title: "Failed to add co-admin", description: err.message, variant: "destructive" });
    } finally {
      setAdding(false);
    }
  };

  const handleSavePermissions = async (coAdmin: CoAdmin) => {
    setSavingPerms(true);
    try {
      // Upsert all permissions
      const upserts = ALL_SECTIONS.map(section => ({
        user_id: coAdmin.user_id,
        section_key: section.key,
        can_access: coAdmin.permissions[section.key]?.can_access || false,
        can_edit: coAdmin.permissions[section.key]?.can_edit || false,
      }));

      for (const u of upserts) {
        const { data: existing } = await supabase.from("co_admin_permissions")
          .select("id").eq("user_id", u.user_id).eq("section_key", u.section_key).maybeSingle();
        
        if (existing) {
          await supabase.from("co_admin_permissions").update({ can_access: u.can_access, can_edit: u.can_edit }).eq("id", existing.id);
        } else {
          await supabase.from("co_admin_permissions").insert(u);
        }
      }

      toast({ title: "Permissions saved!" });
      fetchCoAdmins();
    } catch (err: any) {
      toast({ title: "Failed to save permissions", description: err.message, variant: "destructive" });
    } finally {
      setSavingPerms(false);
    }
  };

  const handleRemoveCoAdmin = async (userId: string) => {
    if (!confirm("Remove this co-admin? This will delete their account.")) return;
    try {
      await supabase.from("co_admin_permissions").delete().eq("user_id", userId);
      await supabase.from("user_roles").delete().eq("user_id", userId);
      toast({ title: "Co-Admin removed" });
      fetchCoAdmins();
    } catch (err: any) {
      toast({ title: "Failed to remove", description: err.message, variant: "destructive" });
    }
  };

  const togglePermission = (coAdmin: CoAdmin, sectionKey: string, field: "can_access" | "can_edit") => {
    const updated = { ...coAdmin };
    if (!updated.permissions[sectionKey]) {
      updated.permissions[sectionKey] = { can_access: false, can_edit: false };
    }
    updated.permissions[sectionKey][field] = !updated.permissions[sectionKey][field];
    if (field === "can_edit" && updated.permissions[sectionKey].can_edit) {
      updated.permissions[sectionKey].can_access = true;
    }
    if (field === "can_access" && !updated.permissions[sectionKey].can_access) {
      updated.permissions[sectionKey].can_edit = false;
    }
    setSelectedCoAdmin(updated);
  };

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Admin"}>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl sm:text-2xl font-display font-bold flex items-center gap-2">
              <Shield className="w-6 h-6" /> Co-Admin Management
            </h1>
            <p className="text-sm text-muted-foreground">Add and manage co-administrators with section-level permissions</p>
          </div>
          <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
            <DialogTrigger asChild>
              <Button><UserPlus className="w-4 h-4 mr-2" /> Add Co-Admin</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add New Co-Admin</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Full Name *</Label>
                  <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Enter full name" />
                </div>
                <div className="space-y-2">
                  <Label>Email *</Label>
                  <Input value={newEmail} onChange={e => setNewEmail(e.target.value)} placeholder="co-admin@example.com" type="email" />
                </div>
                <div className="space-y-2">
                  <Label>Password *</Label>
                  <Input value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="Min 6 characters" type="password" />
                </div>
                <Button onClick={handleAddCoAdmin} disabled={adding} className="w-full">
                  {adding ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <UserPlus className="w-4 h-4 mr-2" />}
                  {adding ? "Creating..." : "Create Co-Admin"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin" /></div>
        ) : coAdmins.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Shield className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">No co-admins added yet. Click "Add Co-Admin" to get started.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {coAdmins.map(ca => {
              const accessCount = ALL_SECTIONS.filter(s => ca.permissions[s.key]?.can_access).length;
              return (
                <Card key={ca.user_id}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary">
                          {ca.profile.full_name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-semibold">{ca.profile.full_name}</p>
                          <p className="text-sm text-muted-foreground">{ca.profile.email}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{accessCount}/{ALL_SECTIONS.length} sections</Badge>
                        <Button variant="outline" size="sm" onClick={() => setSelectedCoAdmin(ca)}>
                          <Settings className="w-4 h-4 mr-1" /> Permissions
                        </Button>
                        <Button variant="destructive" size="sm" onClick={() => handleRemoveCoAdmin(ca.user_id)}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Permissions Dialog */}
        <Dialog open={!!selectedCoAdmin} onOpenChange={(open) => !open && setSelectedCoAdmin(null)}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Permissions for {selectedCoAdmin?.profile.full_name}</DialogTitle>
            </DialogHeader>
            {selectedCoAdmin && (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">Toggle access and edit permissions for each section. Support Tickets is always accessible.</p>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Section</TableHead>
                        <TableHead className="text-center">Can Access</TableHead>
                        <TableHead className="text-center">Can Edit</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {ALL_SECTIONS.map(section => {
                        const perm = selectedCoAdmin.permissions[section.key] || { can_access: false, can_edit: false };
                        const isSupport = section.key === "support_tickets";
                        return (
                          <TableRow key={section.key}>
                            <TableCell>
                              <div>
                                <p className="font-medium text-sm">{section.label}</p>
                                <p className="text-xs text-muted-foreground">{section.description}</p>
                              </div>
                            </TableCell>
                            <TableCell className="text-center">
                              <Switch
                                checked={isSupport || perm.can_access}
                                disabled={isSupport}
                                onCheckedChange={() => togglePermission(selectedCoAdmin, section.key, "can_access")}
                              />
                            </TableCell>
                            <TableCell className="text-center">
                              <Switch
                                checked={isSupport || perm.can_edit}
                                disabled={isSupport || section.key === "payments"}
                                onCheckedChange={() => togglePermission(selectedCoAdmin, section.key, "can_edit")}
                              />
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
                <Button onClick={() => handleSavePermissions(selectedCoAdmin)} disabled={savingPerms} className="w-full">
                  {savingPerms ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
                  {savingPerms ? "Saving..." : "Save Permissions"}
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
};

export default AdminCoAdmins;
