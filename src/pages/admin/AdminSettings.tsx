import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Settings, Bell, Shield, Building, Loader2, Key, Phone, Clock, Share2, Facebook, Twitter, Instagram, Linkedin, User, Camera, Upload } from "lucide-react";

interface InstituteSettings {
  name: string;
  email: string;
  phone1: string;
  phone2: string;
  address: string;
  workingDays: string;
  workingHours: string;
}

interface SocialMediaSettings {
  facebook: string;
  twitter: string;
  instagram: string;
  linkedin: string;
}

interface NotificationSettings {
  emailNotifications: boolean;
  smsNotifications: boolean;
  paymentAlerts: boolean;
  enrollmentAlerts: boolean;
}

const AdminSettings = () => {
  const { profile, user } = useAuth();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ current: "", new: "", confirm: "" });
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [adminName, setAdminName] = useState("");
  const [adminBio, setAdminBio] = useState("");
  const [adminPhone, setAdminPhone] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminAvatar, setAdminAvatar] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  const [instituteSettings, setInstituteSettings] = useState<InstituteSettings>({
    name: "National Computer Training Centre",
    email: "nctcon6@gmail.com",
    phone1: "+91 7488315530",
    phone2: "+91 3512224464",
    address: "Main Road, City Center, Your City, State - 000000",
    workingDays: "Monday - Saturday",
    workingHours: "9:00 AM - 6:00 PM",
  });

  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>({
    emailNotifications: true,
    smsNotifications: true,
    paymentAlerts: true,
    enrollmentAlerts: false,
  });

  const [securitySettings, setSecuritySettings] = useState({
    twoFactorEnabled: false,
  });

  const [socialMediaSettings, setSocialMediaSettings] = useState<SocialMediaSettings>({
    facebook: "",
    twitter: "",
    instagram: "",
    linkedin: "",
  });

  const [isSavingSocial, setIsSavingSocial] = useState(false);

  useEffect(() => {
    loadSettings();
    if (profile) {
      setAdminName(profile.full_name || "");
      setAdminBio((profile as any).bio || "");
      setAdminPhone(profile.phone || "");
      setAdminEmail(profile.email || "");
      setAdminAvatar(profile.avatar_url || null);
    }
  }, [profile]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;

    setIsUploadingAvatar(true);
    try {
      const fileExt = file.name.split('.').pop();
      const filePath = `${profile.user_id}/avatar.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      const avatarUrl = urlData.publicUrl + `?t=${Date.now()}`;
      
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: avatarUrl })
        .eq('id', profile.id);

      if (updateError) throw updateError;
      
      setAdminAvatar(avatarUrl);
      toast({ title: "Profile photo updated successfully!" });
    } catch (error: any) {
      toast({ title: "Error uploading photo", description: error.message, variant: "destructive" });
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!profile) return;
    setIsSavingProfile(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: adminName,
          bio: adminBio,
          phone: adminPhone,
          email: adminEmail,
        })
        .eq('id', profile.id);

      if (error) throw error;
      toast({ title: "Profile updated", description: "Your profile has been updated successfully." });
    } catch (error: any) {
      toast({ title: "Error saving profile", description: error.message, variant: "destructive" });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const loadSettings = async () => {
    setIsLoading(true);
    try {
      // Load institute settings
      const { data: instituteData } = await supabase
        .from("payment_settings")
        .select("setting_key, setting_value")
        .in("setting_key", [
          "institute_name", "institute_email", "institute_phone1", "institute_phone2",
          "institute_address", "institute_working_days", "institute_working_hours"
        ]);

      if (instituteData) {
        const settings = { ...instituteSettings };
        instituteData.forEach((item) => {
          if (item.setting_key === "institute_name") settings.name = item.setting_value;
          if (item.setting_key === "institute_email") settings.email = item.setting_value;
          if (item.setting_key === "institute_phone1") settings.phone1 = item.setting_value;
          if (item.setting_key === "institute_phone2") settings.phone2 = item.setting_value;
          if (item.setting_key === "institute_address") settings.address = item.setting_value;
          if (item.setting_key === "institute_working_days") settings.workingDays = item.setting_value;
          if (item.setting_key === "institute_working_hours") settings.workingHours = item.setting_value;
        });
        setInstituteSettings(settings);
      }

      // Load notification settings
      const { data: notifData } = await supabase
        .from("payment_settings")
        .select("setting_key, setting_value")
        .in("setting_key", ["notif_email", "notif_sms", "notif_payment", "notif_enrollment"]);

      if (notifData) {
        const settings = { ...notificationSettings };
        notifData.forEach((item) => {
          if (item.setting_key === "notif_email") settings.emailNotifications = item.setting_value === "true";
          if (item.setting_key === "notif_sms") settings.smsNotifications = item.setting_value === "true";
          if (item.setting_key === "notif_payment") settings.paymentAlerts = item.setting_value === "true";
          if (item.setting_key === "notif_enrollment") settings.enrollmentAlerts = item.setting_value === "true";
        });
        setNotificationSettings(settings);
      }

      // Load security settings
      const { data: securityData } = await supabase
        .from("payment_settings")
        .select("setting_key, setting_value")
        .eq("setting_key", "two_factor_enabled");

      if (securityData && securityData.length > 0) {
        setSecuritySettings({ twoFactorEnabled: securityData[0].setting_value === "true" });
      }

      // Load social media settings
      const { data: socialData } = await supabase
        .from("payment_settings")
        .select("setting_key, setting_value")
        .in("setting_key", ["social_facebook", "social_twitter", "social_instagram", "social_linkedin"]);

      if (socialData) {
        const settings = { ...socialMediaSettings };
        socialData.forEach((item) => {
          if (item.setting_key === "social_facebook") settings.facebook = item.setting_value || "";
          if (item.setting_key === "social_twitter") settings.twitter = item.setting_value || "";
          if (item.setting_key === "social_instagram") settings.instagram = item.setting_value || "";
          if (item.setting_key === "social_linkedin") settings.linkedin = item.setting_value || "";
        });
        setSocialMediaSettings(settings);
      }
    } catch (error) {
      console.error("Error loading settings:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const saveSetting = async (key: string, value: string) => {
    const { data: existing } = await supabase
      .from("payment_settings")
      .select("id")
      .eq("setting_key", key)
      .single();

    if (existing) {
      await supabase
        .from("payment_settings")
        .update({ setting_value: value })
        .eq("setting_key", key);
    } else {
      await supabase
        .from("payment_settings")
        .insert({ setting_key: key, setting_value: value });
    }
  };

  const handleSaveInstitute = async () => {
    setIsSaving(true);
    try {
      await Promise.all([
        saveSetting("institute_name", instituteSettings.name),
        saveSetting("institute_email", instituteSettings.email),
        saveSetting("institute_phone1", instituteSettings.phone1),
        saveSetting("institute_phone2", instituteSettings.phone2),
        saveSetting("institute_address", instituteSettings.address),
        saveSetting("institute_working_days", instituteSettings.workingDays),
        saveSetting("institute_working_hours", instituteSettings.workingHours),
      ]);

      toast({
        title: "Settings saved",
        description: "Institute settings have been updated successfully.",
      });
    } catch (error: any) {
      toast({
        title: "Error saving settings",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleNotificationChange = async (key: keyof NotificationSettings, value: boolean) => {
    const newSettings = { ...notificationSettings, [key]: value };
    setNotificationSettings(newSettings);

    try {
      const settingKeyMap: Record<string, string> = {
        emailNotifications: "notif_email",
        smsNotifications: "notif_sms",
        paymentAlerts: "notif_payment",
        enrollmentAlerts: "notif_enrollment",
      };
      await saveSetting(settingKeyMap[key], value.toString());
      toast({ title: "Notification setting updated" });
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleSecurityChange = async (enabled: boolean) => {
    setSecuritySettings({ twoFactorEnabled: enabled });

    try {
      await saveSetting("two_factor_enabled", enabled.toString());
      toast({
        title: enabled ? "Two-Factor Authentication Enabled" : "Two-Factor Authentication Disabled",
        description: enabled 
          ? "Your account is now more secure with 2FA." 
          : "Two-factor authentication has been disabled.",
      });
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleSaveSocialMedia = async () => {
    setIsSavingSocial(true);
    try {
      await Promise.all([
        saveSetting("social_facebook", socialMediaSettings.facebook),
        saveSetting("social_twitter", socialMediaSettings.twitter),
        saveSetting("social_instagram", socialMediaSettings.instagram),
        saveSetting("social_linkedin", socialMediaSettings.linkedin),
      ]);

      toast({
        title: "Social media links saved",
        description: "Your social media links have been updated successfully.",
      });
    } catch (error: any) {
      toast({
        title: "Error saving social media links",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsSavingSocial(false);
    }
  };

  const handleChangePassword = async () => {
    if (passwordForm.new !== passwordForm.confirm) {
      toast({ title: "Error", description: "New passwords don't match", variant: "destructive" });
      return;
    }

    if (passwordForm.new.length < 6) {
      toast({ title: "Error", description: "Password must be at least 6 characters", variant: "destructive" });
      return;
    }

    setIsChangingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: passwordForm.new
      });

      if (error) throw error;

      toast({
        title: "Password changed",
        description: "Your password has been updated successfully.",
      });
      setIsPasswordDialogOpen(false);
      setPasswordForm({ current: "", new: "", confirm: "" });
    } catch (error: any) {
      toast({
        title: "Error changing password",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsChangingPassword(false);
    }
  };

  if (isLoading) {
    return (
      <DashboardLayout role="admin" userName={profile?.full_name || "Admin"}>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Admin"}>
      <div className="space-y-6">
        <h1 className="text-2xl font-display font-bold">Settings</h1>

        <div className="grid gap-6">
          {/* Admin Profile Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="w-5 h-5" />
                Admin Profile
              </CardTitle>
              <CardDescription>Update your name, photo, and personal details</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex flex-col sm:flex-row items-center gap-6">
                <div className="relative group">
                  <Avatar className="w-24 h-24 border-4 border-muted">
                    <AvatarImage src={adminAvatar || undefined} alt={adminName} />
                    <AvatarFallback className="text-2xl bg-primary/10 text-primary">
                      {adminName?.charAt(0)?.toUpperCase() || "A"}
                    </AvatarFallback>
                  </Avatar>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingAvatar}
                    className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    {isUploadingAvatar ? (
                      <Loader2 className="w-6 h-6 text-white animate-spin" />
                    ) : (
                      <Camera className="w-6 h-6 text-white" />
                    )}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleAvatarUpload}
                  />
                </div>
                <div className="flex-1 space-y-1 text-center sm:text-left">
                  <h3 className="text-xl font-bold">{adminName || "Admin"}</h3>
                  <p className="text-sm text-muted-foreground">Administrator</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingAvatar}
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    {isUploadingAvatar ? "Uploading..." : "Change Photo"}
                  </Button>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Full Name</Label>
                  <Input
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Enter your full name"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="Enter your email"
                  />
                </div>
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Phone</Label>
                  <Input
                    value={adminPhone}
                    onChange={(e) => setAdminPhone(e.target.value)}
                    placeholder="Enter your phone number"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Bio</Label>
                <Textarea
                  value={adminBio}
                  onChange={(e) => setAdminBio(e.target.value)}
                  placeholder="Write a short bio about yourself"
                  rows={3}
                />
              </div>
              <Button onClick={handleSaveProfile} disabled={isSavingProfile}>
                {isSavingProfile && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Save Profile
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building className="w-5 h-5" />
                Institute Settings
              </CardTitle>
              <CardDescription>Configure your institute details displayed on the website</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Institute Name</Label>
                  <Input
                    value={instituteSettings.name}
                    onChange={(e) => setInstituteSettings({ ...instituteSettings, name: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Contact Email</Label>
                  <Input
                    value={instituteSettings.email}
                    onChange={(e) => setInstituteSettings({ ...instituteSettings, email: e.target.value })}
                  />
                </div>
              </div>
              
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Phone className="w-4 h-4" />
                    Phone Number 1
                  </Label>
                  <Input
                    value={instituteSettings.phone1}
                    onChange={(e) => setInstituteSettings({ ...instituteSettings, phone1: e.target.value })}
                    placeholder="+91 7488315530"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Phone className="w-4 h-4" />
                    Phone Number 2
                  </Label>
                  <Input
                    value={instituteSettings.phone2}
                    onChange={(e) => setInstituteSettings({ ...instituteSettings, phone2: e.target.value })}
                    placeholder="+91 3512224464"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Address</Label>
                <Input
                  value={instituteSettings.address}
                  onChange={(e) => setInstituteSettings({ ...instituteSettings, address: e.target.value })}
                />
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Clock className="w-4 h-4" />
                    Working Days
                  </Label>
                  <Input
                    value={instituteSettings.workingDays}
                    onChange={(e) => setInstituteSettings({ ...instituteSettings, workingDays: e.target.value })}
                    placeholder="Monday - Saturday"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Clock className="w-4 h-4" />
                    Working Hours
                  </Label>
                  <Input
                    value={instituteSettings.workingHours}
                    onChange={(e) => setInstituteSettings({ ...instituteSettings, workingHours: e.target.value })}
                    placeholder="9:00 AM - 6:00 PM"
                  />
                </div>
              </div>

              <Button onClick={handleSaveInstitute} disabled={isSaving}>
                {isSaving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Save Changes
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Share2 className="w-5 h-5" />
                Social Media Links
              </CardTitle>
              <CardDescription>Configure your social media profile URLs</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Facebook className="w-4 h-4 text-blue-600" />
                    Facebook URL
                  </Label>
                  <Input
                    value={socialMediaSettings.facebook}
                    onChange={(e) => setSocialMediaSettings({ ...socialMediaSettings, facebook: e.target.value })}
                    placeholder="https://facebook.com/yourpage"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Twitter className="w-4 h-4 text-sky-500" />
                    Twitter URL
                  </Label>
                  <Input
                    value={socialMediaSettings.twitter}
                    onChange={(e) => setSocialMediaSettings({ ...socialMediaSettings, twitter: e.target.value })}
                    placeholder="https://twitter.com/yourhandle"
                  />
                </div>
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Instagram className="w-4 h-4 text-pink-600" />
                    Instagram URL
                  </Label>
                  <Input
                    value={socialMediaSettings.instagram}
                    onChange={(e) => setSocialMediaSettings({ ...socialMediaSettings, instagram: e.target.value })}
                    placeholder="https://instagram.com/yourhandle"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Linkedin className="w-4 h-4 text-blue-700" />
                    LinkedIn URL
                  </Label>
                  <Input
                    value={socialMediaSettings.linkedin}
                    onChange={(e) => setSocialMediaSettings({ ...socialMediaSettings, linkedin: e.target.value })}
                    placeholder="https://linkedin.com/company/yourcompany"
                  />
                </div>
              </div>
              <Button onClick={handleSaveSocialMedia} disabled={isSavingSocial}>
                {isSavingSocial && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Save Social Media Links
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="w-5 h-5" />
                Notifications
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { key: "emailNotifications" as const, label: "Email Notifications" },
                { key: "smsNotifications" as const, label: "SMS Notifications" },
                { key: "paymentAlerts" as const, label: "Payment Alerts" },
                { key: "enrollmentAlerts" as const, label: "New Enrollment Alerts" },
              ].map((item) => (
                <div key={item.key} className="flex items-center justify-between p-4 border rounded-lg">
                  <span className="font-medium">{item.label}</span>
                  <Switch
                    checked={notificationSettings[item.key]}
                    onCheckedChange={(checked) => handleNotificationChange(item.key, checked)}
                  />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5" />
                Security
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div>
                  <h4 className="font-medium">Two-Factor Authentication</h4>
                  <p className="text-sm text-muted-foreground">Add extra security to your account</p>
                </div>
                <Switch
                  checked={securitySettings.twoFactorEnabled}
                  onCheckedChange={handleSecurityChange}
                />
              </div>

              <Dialog open={isPasswordDialogOpen} onOpenChange={setIsPasswordDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" className="w-full sm:w-auto">
                    <Key className="w-4 h-4 mr-2" />
                    Change Password
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Change Password</DialogTitle>
                    <DialogDescription>
                      Enter your new password below
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label>New Password</Label>
                      <Input
                        type="password"
                        value={passwordForm.new}
                        onChange={(e) => setPasswordForm({ ...passwordForm, new: e.target.value })}
                        placeholder="Enter new password"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Confirm New Password</Label>
                      <Input
                        type="password"
                        value={passwordForm.confirm}
                        onChange={(e) => setPasswordForm({ ...passwordForm, confirm: e.target.value })}
                        placeholder="Confirm new password"
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsPasswordDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleChangePassword} disabled={isChangingPassword}>
                      {isChangingPassword && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      Change Password
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default AdminSettings;