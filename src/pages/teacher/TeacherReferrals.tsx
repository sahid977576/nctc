import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Copy, Users, Gift, Share2, Lock, Unlock, CheckCircle2, ExternalLink, Trophy } from "lucide-react";

const TeacherReferrals = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [referralCode, setReferralCode] = useState("");
  const [referrals, setReferrals] = useState<any[]>([]);
  const [rewards, setRewards] = useState<any[]>([]);
  const [userRewards, setUserRewards] = useState<any[]>([]);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const referralLink = `https://www.nctc.in.net/register?ref=${referralCode}`;

  useEffect(() => {
    if (profile?.id) fetchData();
  }, [profile?.id]);

  const fetchData = async () => {
    setLoading(true);
    const [profileRes, referralsRes, rewardsRes, userRewardsRes] = await Promise.all([
      supabase.from("profiles").select("referral_code").eq("id", profile!.id).single(),
      supabase.from("referrals").select("*, referred:referred_user_id(full_name, email, created_at)").eq("referrer_id", profile!.id),
      supabase.from("referral_rewards").select("*").eq("is_active", true).or("target_role.eq.all,target_role.eq.teacher"),
      supabase.from("user_referral_rewards").select("*, reward:reward_id(title, description, image_url, condition_count)").eq("user_id", profile!.id),
    ]);
    setReferralCode(profileRes.data?.referral_code || "");
    setReferrals(referralsRes.data || []);
    setRewards(rewardsRes.data || []);
    setUserRewards(userRewardsRes.data || []);

    // Leaderboard - top referrers among teachers
    const { data: allRefs } = await supabase.from("referrals").select("referrer_id").eq("referrer_role", "teacher").eq("status", "confirmed");
    if (allRefs) {
      const counts: Record<string, number> = {};
      allRefs.forEach((r) => { counts[r.referrer_id] = (counts[r.referrer_id] || 0) + 1; });
      const topIds = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 10);
      if (topIds.length > 0) {
        const { data: profiles } = await supabase.from("profiles").select("id, full_name, avatar_url").in("id", topIds.map((t) => t[0]));
        const lb = topIds.map(([id, count]) => ({ ...profiles?.find((p) => p.id === id), count }));
        setLeaderboard(lb);
      }
    }
    setLoading(false);
  };

  const copyLink = () => {
    navigator.clipboard.writeText(referralLink);
    toast({ title: "Copied!", description: "Referral link copied to clipboard." });
  };

  const shareWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(`Join NCTC for professional computer training! Register: ${referralLink}`)}`, "_blank");
  };

  const confirmedCount = referrals.filter((r) => r.status === "confirmed").length;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-display font-bold">Refer Students</h1>
          <p className="text-muted-foreground">Refer students and earn special teacher rewards</p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <Card><CardContent className="pt-6 text-center"><Users className="w-8 h-8 mx-auto text-primary mb-2" /><p className="text-2xl font-bold">{referrals.length}</p><p className="text-xs text-muted-foreground">Total Referrals</p></CardContent></Card>
          <Card><CardContent className="pt-6 text-center"><CheckCircle2 className="w-8 h-8 mx-auto text-green-500 mb-2" /><p className="text-2xl font-bold">{confirmedCount}</p><p className="text-xs text-muted-foreground">Confirmed</p></CardContent></Card>
          <Card><CardContent className="pt-6 text-center"><Gift className="w-8 h-8 mx-auto text-amber-500 mb-2" /><p className="text-2xl font-bold">{userRewards.filter((r) => r.status === "unlocked").length}</p><p className="text-xs text-muted-foreground">Rewards Earned</p></CardContent></Card>
        </div>

        {/* Referral Link */}
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Share2 className="w-5 h-5" /> Your Referral Link</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input value={referralLink} readOnly className="font-mono text-sm" />
              <Button onClick={copyLink} variant="outline"><Copy className="w-4 h-4" /></Button>
            </div>
            <Badge variant="outline" className="font-mono text-lg px-4 py-1">{referralCode}</Badge>
            <div className="flex gap-2">
              <Button onClick={shareWhatsApp} variant="outline" className="bg-green-50 hover:bg-green-100 text-green-700 border-green-200">
                <ExternalLink className="w-4 h-4 mr-2" /> Share on WhatsApp
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Rewards */}
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Gift className="w-5 h-5" /> Teacher Rewards</CardTitle></CardHeader>
          <CardContent>
            <div className="grid sm:grid-cols-2 gap-4">
              {rewards.map((reward) => {
                const isUnlocked = confirmedCount >= reward.condition_count;
                return (
                  <div key={reward.id} className={`rounded-xl border p-4 ${isUnlocked ? "border-green-300 bg-green-50/50 dark:bg-green-950/20" : "opacity-60"}`}>
                    {reward.image_url && <img src={reward.image_url} alt={reward.title} className="w-full h-32 object-cover rounded-lg mb-3" />}
                    <h4 className="font-semibold">{reward.title}</h4>
                    {reward.description && <p className="text-xs text-muted-foreground mt-1">{reward.description}</p>}
                    <div className="flex items-center justify-between mt-3">
                      <span className="text-xs text-muted-foreground">{reward.condition_count} referrals</span>
                      {isUnlocked ? <Badge className="bg-green-500"><Unlock className="w-3 h-3 mr-1" /> Unlocked</Badge> : <Badge variant="outline"><Lock className="w-3 h-3 mr-1" /> {reward.condition_count - confirmedCount} more</Badge>}
                    </div>
                    <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden"><div className="h-full bg-primary rounded-full" style={{ width: `${Math.min(100, (confirmedCount / reward.condition_count) * 100)}%` }} /></div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Leaderboard */}
        {leaderboard.length > 0 && (
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Trophy className="w-5 h-5 text-amber-500" /> Top Referrers</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-2">
                {leaderboard.map((entry, i) => (
                  <div key={i} className="flex items-center justify-between p-3 rounded-lg border">
                    <div className="flex items-center gap-3">
                      <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${i === 0 ? "bg-amber-100 text-amber-700" : i === 1 ? "bg-gray-100 text-gray-700" : "bg-orange-100 text-orange-700"}`}>{i + 1}</span>
                      <span className="font-medium">{entry.full_name || "Teacher"}</span>
                    </div>
                    <Badge variant="outline">{entry.count} referrals</Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Referral History */}
        <Card>
          <CardHeader><CardTitle>Referral History</CardTitle></CardHeader>
          <CardContent>
            {referrals.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No referrals yet. Share your link!</p>
            ) : (
              <div className="space-y-3">
                {referrals.map((ref) => (
                  <div key={ref.id} className="flex items-center justify-between p-3 rounded-lg border">
                    <div>
                      <p className="font-medium">{(ref.referred as any)?.full_name || "Student"}</p>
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

export default TeacherReferrals;
