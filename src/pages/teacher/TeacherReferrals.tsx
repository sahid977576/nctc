import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Copy, Users, Gift, Share2, Lock, Unlock, CheckCircle2, ExternalLink, Trophy } from "lucide-react";

const BASE_URL = "https://nctc.in.net";

const TeacherReferrals = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [referralCode, setReferralCode] = useState("");
  const [referrals, setReferrals] = useState<any[]>([]);
  const [rewards, setRewards] = useState<any[]>([]);
  const [userRewards, setUserRewards] = useState<any[]>([]);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [loading, setLoading] = useState(true);

  const getReferralLink = () => {
    let link = `${BASE_URL}/register?ref=${referralCode}`;
    if (selectedCourse) {
      const course = courses.find((c) => c.id === selectedCourse);
      if (course) link += `&course=${encodeURIComponent(course.slug || course.title)}`;
    }
    return link;
  };

  useEffect(() => {
    if (profile?.id) fetchData();
  }, [profile?.id]);

  const fetchData = async () => {
    setLoading(true);
    const [profileRes, referralsRes, rewardsRes, userRewardsRes, coursesRes] = await Promise.all([
      supabase.from("profiles").select("referral_code").eq("id", profile!.id).single(),
      supabase.from("referrals").select("*, referred:referred_user_id(full_name, email, created_at)").eq("referrer_id", profile!.id),
      supabase.from("referral_rewards").select("*").eq("is_active", true).or("target_role.eq.all,target_role.eq.teacher"),
      supabase.from("user_referral_rewards").select("*, reward:reward_id(title, description, image_url, condition_count)").eq("user_id", profile!.id),
      supabase.from("courses").select("id, title, slug").eq("is_active", true),
    ]);
    setReferralCode(profileRes.data?.referral_code || "");
    setReferrals(referralsRes.data || []);
    setRewards(rewardsRes.data || []);
    setUserRewards(userRewardsRes.data || []);
    setCourses(coursesRes.data || []);

    const { data: allRefs } = await supabase.from("referrals").select("referrer_id").eq("referrer_role", "teacher").eq("status", "confirmed");
    if (allRefs && allRefs.length > 0) {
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
    navigator.clipboard.writeText(getReferralLink());
    toast({ title: "Copied!", description: "Referral link copied to clipboard." });
  };

  const shareWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(`Join NCTC for professional computer training! Register: ${getReferralLink()}`)}`, "_blank");
  };

  const confirmedCount = referrals.filter((r) => r.status === "confirmed").length;

  return (
    <DashboardLayout role="teacher" userName={profile?.full_name || "Teacher"} userSubtitle="">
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

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Share2 className="w-5 h-5" /> Your Referral Link</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <Select value={selectedCourse} onValueChange={setSelectedCourse}>
              <SelectTrigger><SelectValue placeholder="Select course to refer (optional)" /></SelectTrigger>
              <SelectContent>
                {courses.map((c) => (<SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>))}
              </SelectContent>
            </Select>
            <div className="flex gap-2">
              <Input value={getReferralLink()} readOnly className="font-mono text-sm" />
              <Button onClick={copyLink} variant="outline"><Copy className="w-4 h-4" /></Button>
            </div>
            <Badge variant="outline" className="font-mono text-lg px-4 py-1">{referralCode}</Badge>
            <Button onClick={shareWhatsApp} variant="outline">
              <ExternalLink className="w-4 h-4 mr-2" /> Share on WhatsApp
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Gift className="w-5 h-5" /> Teacher Rewards</CardTitle></CardHeader>
          <CardContent>
            <div className="grid sm:grid-cols-2 gap-4">
              {rewards.map((reward) => {
                const isUnlocked = confirmedCount >= reward.condition_count;
                return (
                  <div key={reward.id} className={`rounded-xl border p-4 ${isUnlocked ? "border-primary/50 bg-primary/5" : "opacity-60"}`}>
                    {reward.image_url && <img src={reward.image_url} alt={reward.title} className="w-full h-32 object-cover rounded-lg mb-3" />}
                    <h4 className="font-semibold">{reward.title}</h4>
                    <Badge variant="outline" className="text-xs mt-1">{reward.reward_type}</Badge>
                    {reward.description && <p className="text-xs text-muted-foreground mt-1">{reward.description}</p>}
                    <div className="flex items-center justify-between mt-3">
                      <span className="text-xs text-muted-foreground">{reward.condition_count} referrals</span>
                      {isUnlocked ? <Badge><Unlock className="w-3 h-3 mr-1" /> Unlocked</Badge> : <Badge variant="outline"><Lock className="w-3 h-3 mr-1" /> {reward.condition_count - confirmedCount} more</Badge>}
                    </div>
                    <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden"><div className="h-full bg-primary rounded-full" style={{ width: `${Math.min(100, (confirmedCount / reward.condition_count) * 100)}%` }} /></div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {leaderboard.length > 0 && (
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Trophy className="w-5 h-5 text-amber-500" /> Top Referrers</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-2">
                {leaderboard.map((entry, i) => (
                  <div key={i} className="flex items-center justify-between p-3 rounded-lg border">
                    <div className="flex items-center gap-3">
                      <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${i === 0 ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"}`}>{i + 1}</span>
                      <span className="font-medium">{entry.full_name || "Teacher"}</span>
                    </div>
                    <Badge variant="outline">{entry.count} referrals</Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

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
                    <Badge variant={ref.status === "confirmed" ? "default" : "secondary"}>{ref.status}</Badge>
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
