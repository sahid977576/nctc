import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { User, Mail, Phone, Save, Camera } from "lucide-react";

const TeacherProfile = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [isUpdating, setIsUpdating] = useState(false);
  const [formData, setFormData] = useState({
    full_name: profile?.full_name || "",
    phone: profile?.phone || "",
    email: profile?.email || "",
  });

  const handleUpdate = async () => {
    if (!profile?.id) return;
    setIsUpdating(true);
    try {
      const { error } = await supabase.from("profiles").update(formData).eq("id", profile.id);
      if (error) throw error;
      toast({ title: "Profile Updated", description: "Your profile has been updated successfully." });
    } catch (error: any) {
      toast({ variant: "destructive", title: "Error", description: error.message });
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <DashboardLayout role="teacher" userName={profile?.full_name || "Teacher"}>
      <div className="space-y-6">
        <h1 className="text-2xl font-display font-bold">My Profile</h1>

        <Card className="overflow-hidden">
          <div className="h-32 bg-gradient-to-r from-teacher-primary to-teacher-secondary" />
          <CardContent className="relative pt-0">
            <div className="flex flex-col md:flex-row md:items-end gap-4 -mt-12">
              <div className="relative">
                <Avatar className="w-24 h-24 border-4 border-background">
                  <AvatarImage src={profile?.avatar_url || ""} />
                  <AvatarFallback className="text-2xl bg-primary text-primary-foreground">{profile?.full_name?.charAt(0).toUpperCase() || "T"}</AvatarFallback>
                </Avatar>
                <Button size="icon" className="absolute bottom-0 right-0 rounded-full w-8 h-8"><Camera className="w-4 h-4" /></Button>
              </div>
              <div className="flex-1 pb-4">
                <h2 className="text-xl font-bold">{profile?.full_name}</h2>
                <p className="text-muted-foreground">Teacher</p>
              </div>
              <div className="pb-4">
                <Button onClick={handleUpdate} disabled={isUpdating}><Save className="w-4 h-4 mr-2" />{isUpdating ? "Saving..." : "Save Changes"}</Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><User className="w-5 h-5" />Personal Information</CardTitle><CardDescription>Update your personal details</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2"><Label>Full Name</Label><Input value={formData.full_name} onChange={(e) => setFormData({ ...formData, full_name: e.target.value })} /></div>
              <div className="space-y-2"><Label>Username</Label><Input value={profile?.username || ""} disabled className="bg-muted" /></div>
              <div className="space-y-2"><Label>Email</Label><div className="relative"><Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" /><Input type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} className="pl-10" /></div></div>
              <div className="space-y-2"><Label>Phone</Label><div className="relative"><Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" /><Input value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} className="pl-10" /></div></div>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default TeacherProfile;
