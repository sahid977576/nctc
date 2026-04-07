import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Copy, Users, Gift, Share2, Lock, Unlock, CheckCircle2, ExternalLink } from "lucide-react";

const StudentReferrals = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [referralCode, setReferralCode] = useState("");
  const [referrals, setReferrals] = useState<any[]>([]);
  const [rewards, setRewards] = useState<any[]>([]);
  const [userRewards, setUserRewards] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>({});
  const [loading, setLoading] = useState(true);

  const referralLink = `https://www.nctc.in.net/register?ref=${referralCode}`;

  useEffect(() => {
    if (profile?.id) fetchData();
  }, [profile?.id]);

  const fetchData = async () => {
    setLoading(true);
    const [profileRes, referralsRes, rewardsRes, userRewardsRes, settingsRes] = await Promise.all([
      supabase.from("profiles").select("referral_code").eq("id", profile!.id).single(),
      supabase.from("referrals").select("*, referred:referred_user_id(full_name, email, created_at)").eq("referrer_id", profile!.id),
      supabase.from("referral_rewards").select("*").eq("is_active", true).or("target_role.eq.all,target_role.eq.student"),
      supabase.from("user_referral_rewards").select("*, reward:reward_id(title, description, image_url, condition_count)").eq("user_id", profile!.id),
      supabase.from("referral_settings").select("*"),
    ]);
    setReferralCode(profileRes.data?.referral_code || "");
    setReferrals(referralsRes.data || []);
    setRewards(rewardsRes.data || []);
    setUserRewards(userRewardsRes.data || []);
    const s: any = {};
    (settingsRes.data || []).forEach((r: any) => { s[r.setting_key] = r.setting_value; });
    setSettings(s);
    setLoading(false);
  };

  const copyLink = () => {
    navigator.clipboard.writeText(referralLink);
    toast({ title: "Copied!", description: "Referral link copied to clipboard." });
  };

  const shareWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(`Join NCTC and start your computer education! Register here: ${referralLink}`)}`, "_blank");
  };

  const shareFacebook = () => {
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(referralLink)}`, "_blank");
  };

  const confirmedCount = referrals.filter((r) => r.status === "confirmed").length;

  if (settings.referral_enabled === "false") {
    return (
      <DashboardLayout>
        <div className="text-center py-16">
          <Users className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
          <h2 className="text-xl font-bold">Referral System Unavailable</h2>
          <p className="text-muted-foreground">The referral system is currently disabled.</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-display font-bold">My Referrals</h1>
          <p className="text-muted-foreground">Refer friends and earn rewards</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card><CardContent className="pt-6 text-center"><Users className="w-8 h-8 mx-auto text-primary mb-2" /><p className="text-2xl font-bold">{referrals.length}</p><p className="text-xs text-muted-foreground">Total Referrals</p></CardContent></Card>
          <Card><CardContent className="pt-6 text-center"><CheckCircle2 className="w-8 h-8 mx-auto text-green-500 mb-2" /><p className="text-2xl font-bold">{confirmedCount}</p><p className="text-xs text-muted-foreground">Confirmed</p></CardContent></Card>
          <Card><CardContent className="pt-6 text-center"><Gift className="w-8 h-8 mx-auto text-amber-500 mb-2" /><p className="text-2xl font-bold">{userRewards.filter((r) => r.status === "unlocked").length}</p><p className="text-xs text-muted-foreground">Rewards Earned</p></CardContent></Card>
          <Card><CardContent className="pt-6 text-center"><Lock className="w-8 h-8 mx-auto text-muted-foreground mb-2" /><p className="text-2xl font-bold">{userRewards.filter((r) => r.status === "locked").length}</p><p className="text-xs text-muted-foreground">Locked Rewards</p></CardContent></Card>
        </div>

        {/* Referral Link */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Share2 className="w-5 h-5" /> Your Referral Link</CardTitle>
            <CardDescription>Share this link with friends to earn rewards</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input value={referralLink} readOnly className="font-mono text-sm" />
              <Button onClick={copyLink} variant="outline"><Copy className="w-4 h-4" /></Button>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm text-muted-foreground">Your Code:</span>
              <Badge variant="outline" className="font-mono text-lg px-4 py-1">{referralCode}</Badge>
            </div>
            <div className="flex gap-2">
              <Button onClick={shareWhatsApp} variant="outline" className="flex-1 bg-green-50 hover:bg-green-100 text-green-700 border-green-200">
                <ExternalLink className="w-4 h-4 mr-2" /> WhatsApp
              </Button>
              <Button onClick={shareFacebook} variant="outline" className="flex-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200">
                <ExternalLink className="w-4 h-4 mr-2" /> Facebook
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Rewards */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Gift className="w-5 h-5" /> Available Rewards</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {rewards.map((reward) => {
                const isUnlocked = confirmedCount >= reward.condition_count;
                const earned = userRewards.find((ur) => ur.reward_id === reward.id && ur.status === "unlocked");
                return (
                  <div key={reward.id} className={`relative rounded-xl border p-4 transition-all ${isUnlocked ? "border-green-300 bg-green-50/50 dark:bg-green-950/20" : "border-border opacity-60"}`}>
                    {reward.image_url && <img src={reward.image_url} alt={reward.title} className="w-full h-32 object-cover rounded-lg mb-3" />}
                    <h4 className="font-semibold">{reward.title}</h4>
                    {reward.description && <p className="text-xs text-muted-foreground mt-1">{reward.description}</p>}
                    <div className="flex items-center justify-between mt-3">
                      <span className="text-xs text-muted-foreground">{reward.condition_count} referral{reward.condition_count > 1 ? "s" : ""} needed</span>
                      {earned ? (
                        <Badge className="bg-green-500"><Unlock className="w-3 h-3 mr-1" /> Earned</Badge>
                      ) : isUnlocked ? (
                        <Badge className="bg-amber-500"><Unlock className="w-3 h-3 mr-1" /> Unlocked</Badge>
                      ) : (
                        <Badge variant="outline"><Lock className="w-3 h-3 mr-1" /> {reward.condition_count - confirmedCount} more</Badge>
                      )}
                    </div>
                    {/* Progress bar */}
                    <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${Math.min(100, (confirmedCount / reward.condition_count) * 100)}%` }} />
                    </div>
                  </div>
                );
              })}
              {rewards.length === 0 && <p className="text-muted-foreground col-span-full text-center py-8">No rewards available yet.</p>}
            </div>
          </CardContent>
        </Card>

        {/* Referral List */}
        <Card>
          <CardHeader>
            <CardTitle>Referral History</CardTitle>
          </CardHeader>
          <CardContent>
            {referrals.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No referrals yet. Share your link to get started!</p>
            ) : (
              <div className="space-y-3">
                {referrals.map((ref) => (
                  <div key={ref.id} className="flex items-center justify-between p-3 rounded-lg border">
                    <div>
                      <p className="font-medium">{(ref.referred as any)?.full_name || "Unknown"}</p>
                      <p className="text-xs text-muted-foreground">{new Date(ref.created_at).toLocaleDateString("en-IN")}</p>
                    </div>
                    <Badge className={ref.status === "confirmed" ? "bg-green-500" : "bg-yellow-500"}>{ref.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default StudentReferrals;
