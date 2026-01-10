import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Settings, Bell, Shield, Building } from "lucide-react";

const AdminSettings = () => {
  const { profile } = useAuth();

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Admin"}>
      <div className="space-y-6">
        <h1 className="text-2xl font-display font-bold">Settings</h1>

        <div className="grid gap-6">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Building className="w-5 h-5" />Institute Settings</CardTitle><CardDescription>Configure your institute details</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2"><Label>Institute Name</Label><Input defaultValue="National Computer Training Centre" /></div>
                <div className="space-y-2"><Label>Contact Email</Label><Input defaultValue="info@nctc.edu" /></div>
                <div className="space-y-2"><Label>Contact Phone</Label><Input defaultValue="+91 9876543210" /></div>
                <div className="space-y-2"><Label>Address</Label><Input defaultValue="123 Education Street" /></div>
              </div>
              <Button>Save Changes</Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Bell className="w-5 h-5" />Notifications</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {["Email Notifications", "SMS Notifications", "Payment Alerts", "New Enrollment Alerts"].map((item, i) => (
                <div key={i} className="flex items-center justify-between p-4 border rounded-lg">
                  <span className="font-medium">{item}</span>
                  <Switch defaultChecked={i < 3} />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Shield className="w-5 h-5" />Security</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div><h4 className="font-medium">Two-Factor Authentication</h4><p className="text-sm text-muted-foreground">Add extra security</p></div>
                <Switch />
              </div>
              <Button variant="outline">Change Password</Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default AdminSettings;
