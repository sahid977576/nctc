import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { CreditCard, Save, RotateCcw } from "lucide-react";
import IDCardPreview, { IDCardTemplateSettings } from "@/components/admin/IDCardPreview";

interface IDCardTemplate {
  id: string;
  name: string;
  is_default: boolean;
  primary_color: string;
  secondary_color: string;
  header_text: string;
  footer_text: string;
  logo_url: string | null;
  show_photo: boolean;
  show_qr_code: boolean;
  show_father_name: boolean;
  show_dob: boolean;
  show_phone: boolean;
  show_course: boolean;
  show_validity: boolean;
}

const AdminIDCardTemplates = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [template, setTemplate] = useState<IDCardTemplate | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetchTemplate();
  }, []);

  const fetchTemplate = async () => {
    const { data, error } = await supabase
      .from("id_card_templates")
      .select("*")
      .eq("is_default", true)
      .single();

    if (error) {
      console.error("Error fetching template:", error);
      // Create default template if none exists
      const { data: newTemplate } = await supabase
        .from("id_card_templates")
        .insert({ name: "Default Template", is_default: true })
        .select()
        .single();
      if (newTemplate) setTemplate(newTemplate);
    } else {
      setTemplate(data);
    }
    setIsLoading(false);
  };

  const handleSave = async () => {
    if (!template) return;
    setIsSaving(true);

    const { error } = await supabase
      .from("id_card_templates")
      .update({
        primary_color: template.primary_color,
        secondary_color: template.secondary_color,
        header_text: template.header_text,
        footer_text: template.footer_text,
        logo_url: template.logo_url,
        show_photo: template.show_photo,
        show_qr_code: template.show_qr_code,
        show_father_name: template.show_father_name,
        show_dob: template.show_dob,
        show_phone: template.show_phone,
        show_course: template.show_course,
        show_validity: template.show_validity,
      })
      .eq("id", template.id);

    if (error) {
      toast({ title: "Error saving template", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Template saved successfully!" });
    }
    setIsSaving(false);
  };

  const handleReset = () => {
    if (!template) return;
    setTemplate({
      ...template,
      primary_color: "#1e3a5f",
      secondary_color: "#c9a227",
      header_text: "NATIONAL COMPUTER TRAINING CENTER",
      footer_text: "If found, return to NCTC | nctcon6@gmail.com",
      show_photo: true,
      show_qr_code: true,
      show_father_name: true,
      show_dob: true,
      show_phone: true,
      show_course: true,
      show_validity: true,
    });
  };

  const updateTemplate = (field: keyof IDCardTemplate, value: any) => {
    if (!template) return;
    setTemplate({ ...template, [field]: value });
  };

  const previewSettings: IDCardTemplateSettings = template ? {
    primaryColor: template.primary_color,
    secondaryColor: template.secondary_color,
    headerText: template.header_text,
    footerText: template.footer_text,
    logoUrl: template.logo_url || undefined,
    showPhoto: template.show_photo,
    showQrCode: template.show_qr_code,
    showFatherName: template.show_father_name,
    showDob: template.show_dob,
    showPhone: template.show_phone,
    showCourse: template.show_course,
    showValidity: template.show_validity,
  } : {
    primaryColor: "#1e3a5f",
    secondaryColor: "#c9a227",
    headerText: "NATIONAL COMPUTER TRAINING CENTER",
    footerText: "If found, return to NCTC | nctcon6@gmail.com",
    showPhoto: true,
    showQrCode: true,
    showFatherName: true,
    showDob: true,
    showPhone: true,
    showCourse: true,
    showValidity: true,
  };

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Admin"}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-display font-bold flex items-center gap-2">
            <CreditCard className="w-6 h-6" />
            ID Card Template Settings
          </h1>
          <p className="text-muted-foreground">Customize the design of student ID cards</p>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </div>
        ) : (
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Settings */}
            <div className="space-y-6">
              {/* Colors */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Colors</CardTitle>
                  <CardDescription>Customize the card color scheme</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Primary Color</Label>
                      <div className="flex gap-2">
                        <Input
                          type="color"
                          value={template?.primary_color || "#1e3a5f"}
                          onChange={(e) => updateTemplate("primary_color", e.target.value)}
                          className="w-12 h-10 p-1 cursor-pointer"
                        />
                        <Input
                          value={template?.primary_color || "#1e3a5f"}
                          onChange={(e) => updateTemplate("primary_color", e.target.value)}
                          className="flex-1 font-mono"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Secondary Color</Label>
                      <div className="flex gap-2">
                        <Input
                          type="color"
                          value={template?.secondary_color || "#c9a227"}
                          onChange={(e) => updateTemplate("secondary_color", e.target.value)}
                          className="w-12 h-10 p-1 cursor-pointer"
                        />
                        <Input
                          value={template?.secondary_color || "#c9a227"}
                          onChange={(e) => updateTemplate("secondary_color", e.target.value)}
                          className="flex-1 font-mono"
                        />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Text */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Text Content</CardTitle>
                  <CardDescription>Header and footer text</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Header Text (Institute Name)</Label>
                    <Input
                      value={template?.header_text || ""}
                      onChange={(e) => updateTemplate("header_text", e.target.value)}
                      placeholder="NATIONAL COMPUTER TRAINING CENTER"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Footer Text</Label>
                    <Input
                      value={template?.footer_text || ""}
                      onChange={(e) => updateTemplate("footer_text", e.target.value)}
                      placeholder="If found, return to NCTC | nctcon6@gmail.com"
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Display Options */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Display Options</CardTitle>
                  <CardDescription>Choose which fields to show on the ID card</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="show_photo">Photo</Label>
                      <Switch
                        id="show_photo"
                        checked={template?.show_photo ?? true}
                        onCheckedChange={(v) => updateTemplate("show_photo", v)}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="show_qr_code">QR Code</Label>
                      <Switch
                        id="show_qr_code"
                        checked={template?.show_qr_code ?? true}
                        onCheckedChange={(v) => updateTemplate("show_qr_code", v)}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="show_father_name">Father's Name</Label>
                      <Switch
                        id="show_father_name"
                        checked={template?.show_father_name ?? true}
                        onCheckedChange={(v) => updateTemplate("show_father_name", v)}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="show_dob">Date of Birth</Label>
                      <Switch
                        id="show_dob"
                        checked={template?.show_dob ?? true}
                        onCheckedChange={(v) => updateTemplate("show_dob", v)}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="show_phone">Mobile Number</Label>
                      <Switch
                        id="show_phone"
                        checked={template?.show_phone ?? true}
                        onCheckedChange={(v) => updateTemplate("show_phone", v)}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="show_course">Course Name</Label>
                      <Switch
                        id="show_course"
                        checked={template?.show_course ?? true}
                        onCheckedChange={(v) => updateTemplate("show_course", v)}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="show_validity">Validity Date</Label>
                      <Switch
                        id="show_validity"
                        checked={template?.show_validity ?? true}
                        onCheckedChange={(v) => updateTemplate("show_validity", v)}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Actions */}
              <div className="flex gap-3">
                <Button onClick={handleSave} disabled={isSaving} className="flex-1 gap-2">
                  <Save className="w-4 h-4" />
                  {isSaving ? "Saving..." : "Save Template"}
                </Button>
                <Button variant="outline" onClick={handleReset} className="gap-2">
                  <RotateCcw className="w-4 h-4" />
                  Reset
                </Button>
              </div>
            </div>

            {/* Preview */}
            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Live Preview</CardTitle>
                  <CardDescription>See how the ID card will look</CardDescription>
                </CardHeader>
                <CardContent className="flex justify-center py-8">
                  <IDCardPreview
                    studentName="John Doe"
                    rollNumber="NCTC2025001"
                    registrationNumber="REG/2025/0001"
                    fatherName="Robert Doe"
                    dateOfBirth="15/03/2000"
                    phone="+91 98765 43210"
                    courseName="Adv. Diploma in Computer Applications"
                    photoUrl=""
                    validUntil="31/12/2025"
                    template={previewSettings}
                  />
                </CardContent>
              </Card>

              <p className="text-sm text-muted-foreground text-center">
                Changes will apply to all newly generated ID cards.
              </p>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AdminIDCardTemplates;
