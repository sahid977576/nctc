import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

const CommissionRow = ({ course, existing, onSave }: { course: any; existing: any; onSave: (courseId: string, amount: string) => void }) => {
  const [localVal, setLocalVal] = useState(existing?.commission_amount?.toString() || "0");
  useEffect(() => { setLocalVal(existing?.commission_amount?.toString() || "0"); }, [existing]);
  return (
    <TableRow>
      <TableCell className="font-medium">{course.title}</TableCell>
      <TableCell>₹{course.price?.toLocaleString()}</TableCell>
      <TableCell><Input type="number" className="w-28" value={localVal} onChange={(e) => setLocalVal(e.target.value)} /></TableCell>
      <TableCell><Button size="sm" variant="outline" onClick={() => onSave(course.id, localVal)}>Save</Button></TableCell>
    </TableRow>
  );
};
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Settings, Gift, Users, Plus, Pencil, Trash2, TrendingUp, BarChart3, DollarSign } from "lucide-react";

const AdminReferrals = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [rewards, setRewards] = useState<any[]>([]);
  const [referrals, setReferrals] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [commissions, setCommissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [rewardDialog, setRewardDialog] = useState(false);
  const [editingReward, setEditingReward] = useState<any>(null);
  const [rewardForm, setRewardForm] = useState({ title: "", description: "", image_url: "", reward_type: "gift", condition_count: 1, target_role: "all", is_active: true });
  const [filterRole, setFilterRole] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");

  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    setLoading(true);
    const [sRes, rRes, refRes, cRes, comRes] = await Promise.all([
      supabase.from("referral_settings").select("*"),
      supabase.from("referral_rewards").select("*").order("condition_count"),
      supabase.from("referrals").select("*, referrer:referrer_id(full_name, email), referred:referred_user_id(full_name, email)").order("created_at", { ascending: false }),
      supabase.from("courses").select("id, title, price").eq("is_active", true),
      supabase.from("referral_course_commissions").select("*, course:course_id(title)"),
    ]);
    const s: Record<string, string> = {};
    (sRes.data || []).forEach((r: any) => { s[r.setting_key] = r.setting_value; });
    setSettings(s);
    setRewards(rRes.data || []);
    setReferrals(refRes.data || []);
    setCourses(cRes.data || []);
    setCommissions(comRes.data || []);
    setLoading(false);
  };

  const updateSetting = async (key: string, value: string) => {
    const { error } = await supabase.from("referral_settings").upsert({ setting_key: key, setting_value: value }, { onConflict: "setting_key" });
    if (!error) {
      setSettings((p) => ({ ...p, [key]: value }));
      toast({ title: "Setting Updated" });
    }
  };

  const saveReward = async () => {
    if (!rewardForm.title) return;
    if (editingReward) {
      await supabase.from("referral_rewards").update(rewardForm).eq("id", editingReward.id);
    } else {
      await supabase.from("referral_rewards").insert(rewardForm);
    }
    setRewardDialog(false);
    setEditingReward(null);
    setRewardForm({ title: "", description: "", image_url: "", reward_type: "gift", condition_count: 1, target_role: "all", is_active: true });
    fetchAll();
    toast({ title: editingReward ? "Reward Updated" : "Reward Created" });
  };

  const deleteReward = async (id: string) => {
    await supabase.from("referral_rewards").delete().eq("id", id);
    fetchAll();
    toast({ title: "Reward Deleted" });
  };

  const editReward = (r: any) => {
    setEditingReward(r);
    setRewardForm({ title: r.title, description: r.description || "", image_url: r.image_url || "", reward_type: r.reward_type, condition_count: r.condition_count, target_role: r.target_role, is_active: r.is_active });
    setRewardDialog(true);
  };

  const saveCommission = async (courseId: string, amount: string) => {
    const numAmount = parseFloat(amount) || 0;
    const existing = commissions.find((c) => c.course_id === courseId);
    if (existing) {
      await supabase.from("referral_course_commissions").update({ commission_amount: numAmount }).eq("id", existing.id);
    } else {
      await supabase.from("referral_course_commissions").insert({ course_id: courseId, commission_amount: numAmount });
    }
    fetchAll();
    toast({ title: "Commission Updated" });
  };

  const filteredReferrals = referrals.filter((r) => {
    if (filterRole !== "all" && r.referrer_role !== filterRole) return false;
    if (filterStatus !== "all" && r.status !== filterStatus) return false;
    return true;
  });

  const totalConfirmed = referrals.filter((r) => r.status === "confirmed").length;

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Admin"}>
      <div className="space-y-6">
        <div><h1 className="text-2xl font-display font-bold">Referral Management</h1><p className="text-muted-foreground">Manage referral system, rewards, commissions, and tracking</p></div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card><CardContent className="pt-6 text-center"><Users className="w-8 h-8 mx-auto text-primary mb-2" /><p className="text-2xl font-bold">{referrals.length}</p><p className="text-xs text-muted-foreground">Total Referrals</p></CardContent></Card>
          <Card><CardContent className="pt-6 text-center"><TrendingUp className="w-8 h-8 mx-auto text-green-500 mb-2" /><p className="text-2xl font-bold">{totalConfirmed}</p><p className="text-xs text-muted-foreground">Confirmed</p></CardContent></Card>
          <Card><CardContent className="pt-6 text-center"><Gift className="w-8 h-8 mx-auto text-amber-500 mb-2" /><p className="text-2xl font-bold">{rewards.length}</p><p className="text-xs text-muted-foreground">Active Rewards</p></CardContent></Card>
          <Card><CardContent className="pt-6 text-center"><BarChart3 className="w-8 h-8 mx-auto text-blue-500 mb-2" /><p className="text-2xl font-bold">{referrals.length > 0 ? Math.round((totalConfirmed / referrals.length) * 100) : 0}%</p><p className="text-xs text-muted-foreground">Conversion Rate</p></CardContent></Card>
        </div>

        <Tabs defaultValue="settings">
          <TabsList className="flex-wrap">
            <TabsTrigger value="settings"><Settings className="w-4 h-4 mr-1" /> Settings</TabsTrigger>
            <TabsTrigger value="rewards"><Gift className="w-4 h-4 mr-1" /> Rewards</TabsTrigger>
            <TabsTrigger value="commissions"><DollarSign className="w-4 h-4 mr-1" /> Commissions</TabsTrigger>
            <TabsTrigger value="tracking"><Users className="w-4 h-4 mr-1" /> Tracking</TabsTrigger>
          </TabsList>

          <TabsContent value="settings" className="mt-4">
            <Card>
              <CardHeader><CardTitle>Referral Settings</CardTitle></CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between p-4 rounded-lg border">
                  <div><Label className="text-base">Enable Referral System</Label><p className="text-sm text-muted-foreground">Turn the referral system on or off</p></div>
                  <Switch checked={settings.referral_enabled !== "false"} onCheckedChange={(v) => updateSetting("referral_enabled", v.toString())} />
                </div>
                <div className="flex items-center justify-between p-4 rounded-lg border">
                  <div><Label className="text-base">Enable Referral Discount</Label><p className="text-sm text-muted-foreground">Give discount to referred users on first enrollment</p></div>
                  <Switch checked={settings.referral_discount_enabled === "true"} onCheckedChange={(v) => updateSetting("referral_discount_enabled", v.toString())} />
                </div>
                {settings.referral_discount_enabled === "true" && (
                  <div className="grid sm:grid-cols-3 gap-4 p-4 rounded-lg border">
                    <div className="space-y-2">
                      <Label>Discount Type</Label>
                      <Select value={settings.referral_discount_type || "percentage"} onValueChange={(v) => updateSetting("referral_discount_type", v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="percentage">Percentage (%)</SelectItem>
                          <SelectItem value="fixed">Fixed Amount (₹)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Discount Value</Label>
                      <Input type="number" value={settings.referral_discount_value || ""} onChange={(e) => setSettings((p) => ({ ...p, referral_discount_value: e.target.value }))} onBlur={() => updateSetting("referral_discount_value", settings.referral_discount_value || "0")} placeholder={settings.referral_discount_type === "fixed" ? "₹500" : "10%"} />
                    </div>
                    <div className="space-y-2">
                      <Label>Max Discount (₹)</Label>
                      <Input type="number" value={settings.referral_discount_max || ""} onChange={(e) => setSettings((p) => ({ ...p, referral_discount_max: e.target.value }))} onBlur={() => updateSetting("referral_discount_max", settings.referral_discount_max || "0")} placeholder="Optional max limit" />
                    </div>
                  </div>
                )}
                <div className="space-y-2">
                  <Label>Referral Message</Label>
                  <Textarea value={settings.referral_message || ""} onChange={(e) => setSettings((p) => ({ ...p, referral_message: e.target.value }))} onBlur={() => updateSetting("referral_message", settings.referral_message || "")} />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="rewards" className="mt-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Manage Rewards</CardTitle>
                <Dialog open={rewardDialog} onOpenChange={(v) => { setRewardDialog(v); if (!v) { setEditingReward(null); setRewardForm({ title: "", description: "", image_url: "", reward_type: "gift", condition_count: 1, target_role: "all", is_active: true }); } }}>
                  <DialogTrigger asChild><Button size="sm"><Plus className="w-4 h-4 mr-1" /> Add Reward</Button></DialogTrigger>
                  <DialogContent>
                    <DialogHeader><DialogTitle>{editingReward ? "Edit Reward" : "Add Reward"}</DialogTitle></DialogHeader>
                    <div className="space-y-4">
                      <div><Label>Title *</Label><Input value={rewardForm.title} onChange={(e) => setRewardForm((p) => ({ ...p, title: e.target.value }))} /></div>
                      <div><Label>Description</Label><Textarea value={rewardForm.description} onChange={(e) => setRewardForm((p) => ({ ...p, description: e.target.value }))} /></div>
                      <div><Label>Image URL</Label><Input value={rewardForm.image_url} onChange={(e) => setRewardForm((p) => ({ ...p, image_url: e.target.value }))} placeholder="https://..." /></div>
                      <div className="grid grid-cols-2 gap-4">
                        <div><Label>Reward Type</Label>
                          <Select value={rewardForm.reward_type} onValueChange={(v) => setRewardForm((p) => ({ ...p, reward_type: v }))}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="gift">🎁 Gift (Object)</SelectItem>
                              <SelectItem value="cash">💰 Cash</SelectItem>
                              <SelectItem value="digital">🎫 Digital (Coupon/Upgrade)</SelectItem>
                              <SelectItem value="points">⭐ Points</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div><Label>Referrals Needed</Label><Input type="number" min={1} value={rewardForm.condition_count} onChange={(e) => setRewardForm((p) => ({ ...p, condition_count: parseInt(e.target.value) || 1 }))} /></div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div><Label>Target Role</Label><Select value={rewardForm.target_role} onValueChange={(v) => setRewardForm((p) => ({ ...p, target_role: v }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All</SelectItem><SelectItem value="student">Student</SelectItem><SelectItem value="teacher">Teacher</SelectItem></SelectContent></Select></div>
                        <div className="flex items-center gap-2 pt-6"><Switch checked={rewardForm.is_active} onCheckedChange={(v) => setRewardForm((p) => ({ ...p, is_active: v }))} /><Label>Active</Label></div>
                      </div>
                      <Button onClick={saveReward} className="w-full">{editingReward ? "Update" : "Create"} Reward</Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {rewards.map((r) => (
                    <div key={r.id} className="rounded-xl border p-4">
                      {r.image_url && <img src={r.image_url} alt={r.title} className="w-full h-24 object-cover rounded-lg mb-2" />}
                      <h4 className="font-semibold">{r.title}</h4>
                      <p className="text-xs text-muted-foreground">{r.description}</p>
                      <div className="flex items-center gap-2 mt-2 flex-wrap">
                        <Badge variant="outline">{r.reward_type === "cash" ? "💰 Cash" : r.reward_type === "gift" ? "🎁 Gift" : r.reward_type === "digital" ? "🎫 Digital" : "⭐ Points"}</Badge>
                        <Badge variant="outline">{r.condition_count} referrals</Badge>
                        <Badge variant="outline">{r.target_role}</Badge>
                      </div>
                      <div className="flex gap-2 mt-3">
                        <Button size="sm" variant="outline" onClick={() => editReward(r)}><Pencil className="w-3 h-3" /></Button>
                        <Button size="sm" variant="outline" className="text-destructive" onClick={() => deleteReward(r.id)}><Trash2 className="w-3 h-3" /></Button>
                      </div>
                    </div>
                  ))}
                  {rewards.length === 0 && <p className="text-muted-foreground col-span-full text-center py-8">No rewards created yet.</p>}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="commissions" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><DollarSign className="w-5 h-5" /> Course-wise Commission Settings</CardTitle>
                <CardDescription>Set referral commission amount for each course</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Course</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Commission (₹)</TableHead>
                      <TableHead>Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {courses.map((course) => {
                      const existing = commissions.find((c) => c.course_id === course.id);
                      const [localVal, setLocalVal] = useState(existing?.commission_amount?.toString() || "0");
                      return (
                        <TableRow key={course.id}>
                          <TableCell className="font-medium">{course.title}</TableCell>
                          <TableCell>₹{course.price?.toLocaleString()}</TableCell>
                          <TableCell><Input type="number" className="w-28" value={localVal} onChange={(e) => setLocalVal(e.target.value)} /></TableCell>
                          <TableCell><Button size="sm" variant="outline" onClick={() => saveCommission(course.id, localVal)}>Save</Button></TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="tracking" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Referral Tracking</CardTitle>
                <div className="flex gap-2 mt-2">
                  <Select value={filterRole} onValueChange={setFilterRole}><SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All Roles</SelectItem><SelectItem value="student">Student</SelectItem><SelectItem value="teacher">Teacher</SelectItem></SelectContent></Select>
                  <Select value={filterStatus} onValueChange={setFilterStatus}><SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All Status</SelectItem><SelectItem value="pending">Pending</SelectItem><SelectItem value="confirmed">Confirmed</SelectItem></SelectContent></Select>
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Referrer</TableHead>
                      <TableHead>Referred User</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredReferrals.map((ref) => (
                      <TableRow key={ref.id}>
                        <TableCell>{(ref.referrer as any)?.full_name || "N/A"}</TableCell>
                        <TableCell>{(ref.referred as any)?.full_name || "N/A"}</TableCell>
                        <TableCell><Badge variant="outline">{ref.referrer_role}</Badge></TableCell>
                        <TableCell><Badge variant={ref.status === "confirmed" ? "default" : "secondary"}>{ref.status}</Badge></TableCell>
                        <TableCell>{new Date(ref.created_at).toLocaleDateString("en-IN")}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {filteredReferrals.length === 0 && <p className="text-center text-muted-foreground py-8">No referrals found.</p>}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default AdminReferrals;
