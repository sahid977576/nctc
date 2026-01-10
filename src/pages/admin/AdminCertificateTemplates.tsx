import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Palette, Type, FileText, Eye, Save, RotateCcw } from "lucide-react";

interface CertificateTemplate {
  id: string;
  name: string;
  is_default: boolean;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  font_family: string;
  header_text: string;
  subheader_text: string;
  footer_text: string;
  signature_title: string;
  show_qr_code: boolean;
  show_grade: boolean;
  show_score: boolean;
  logo_url: string | null;
  background_style: string;
}

const defaultTemplate: Omit<CertificateTemplate, "id"> = {
  name: "Default Template",
  is_default: true,
  primary_color: "#1e3a5f",
  secondary_color: "#c9a227",
  accent_color: "#2d5a87",
  font_family: "Times",
  header_text: "National Computer Training Centre",
  subheader_text: "Certificate of Completion",
  footer_text: "This certificate is awarded in recognition of successful completion of the course requirements.",
  signature_title: "Director",
  show_qr_code: true,
  show_grade: true,
  show_score: true,
  logo_url: null,
  background_style: "classic",
};

const fontOptions = [
  { value: "Times", label: "Times New Roman" },
  { value: "Helvetica", label: "Helvetica" },
  { value: "Courier", label: "Courier" },
];

const backgroundStyles = [
  { value: "classic", label: "Classic (Cream with Gold)" },
  { value: "modern", label: "Modern (White with Blue)" },
  { value: "elegant", label: "Elegant (Navy with Gold)" },
  { value: "minimal", label: "Minimal (White)" },
];

const AdminCertificateTemplates = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("appearance");

  // Fetch current template
  const { data: template, isLoading } = useQuery({
    queryKey: ["certificate-template"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("certificate_templates")
        .select("*")
        .eq("is_default", true)
        .single();
      if (error) throw error;
      return data as CertificateTemplate;
    },
  });

  const [formData, setFormData] = useState<Partial<CertificateTemplate>>({});

  // Merge template with form data for display
  const currentValues = { ...defaultTemplate, ...template, ...formData };

  // Update template mutation
  const updateTemplate = useMutation({
    mutationFn: async (updates: Partial<CertificateTemplate>) => {
      if (!template?.id) throw new Error("No template found");
      
      const { error } = await supabase
        .from("certificate_templates")
        .update(updates)
        .eq("id", template.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["certificate-template"] });
      setFormData({});
      toast({ title: "Template saved successfully!" });
    },
    onError: (error: any) => {
      toast({ title: "Error saving template", description: error.message, variant: "destructive" });
    },
  });

  const handleChange = (field: keyof CertificateTemplate, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = () => {
    updateTemplate.mutate(formData);
  };

  const handleReset = () => {
    setFormData({});
    toast({ title: "Changes discarded" });
  };

  const hasChanges = Object.keys(formData).length > 0;

  if (isLoading) {
    return (
      <DashboardLayout role="admin" userName={profile?.full_name || "Admin"} userSubtitle="Administrator">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Admin"} userSubtitle="Administrator">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Certificate Template</h1>
            <p className="text-muted-foreground">Customize how certificates look when generated</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleReset} disabled={!hasChanges}>
              <RotateCcw className="w-4 h-4 mr-2" />
              Discard
            </Button>
            <Button onClick={handleSave} disabled={!hasChanges || updateTemplate.isPending}>
              <Save className="w-4 h-4 mr-2" />
              {updateTemplate.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Settings Panel */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Template Settings</CardTitle>
                <CardDescription>Configure colors, fonts, and content for your certificates</CardDescription>
              </CardHeader>
              <CardContent>
                <Tabs value={activeTab} onValueChange={setActiveTab}>
                  <TabsList className="grid w-full grid-cols-3 mb-6">
                    <TabsTrigger value="appearance" className="gap-2">
                      <Palette className="w-4 h-4" />
                      Appearance
                    </TabsTrigger>
                    <TabsTrigger value="typography" className="gap-2">
                      <Type className="w-4 h-4" />
                      Typography
                    </TabsTrigger>
                    <TabsTrigger value="content" className="gap-2">
                      <FileText className="w-4 h-4" />
                      Content
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="appearance" className="space-y-6">
                    {/* Colors */}
                    <div className="grid sm:grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label>Primary Color</Label>
                        <div className="flex gap-2">
                          <Input
                            type="color"
                            value={currentValues.primary_color}
                            onChange={(e) => handleChange("primary_color", e.target.value)}
                            className="w-12 h-10 p-1 cursor-pointer"
                          />
                          <Input
                            type="text"
                            value={currentValues.primary_color}
                            onChange={(e) => handleChange("primary_color", e.target.value)}
                            className="flex-1 font-mono text-sm"
                          />
                        </div>
                        <p className="text-xs text-muted-foreground">Used for main text and borders</p>
                      </div>
                      <div className="space-y-2">
                        <Label>Secondary Color</Label>
                        <div className="flex gap-2">
                          <Input
                            type="color"
                            value={currentValues.secondary_color}
                            onChange={(e) => handleChange("secondary_color", e.target.value)}
                            className="w-12 h-10 p-1 cursor-pointer"
                          />
                          <Input
                            type="text"
                            value={currentValues.secondary_color}
                            onChange={(e) => handleChange("secondary_color", e.target.value)}
                            className="flex-1 font-mono text-sm"
                          />
                        </div>
                        <p className="text-xs text-muted-foreground">Used for accents and decorations</p>
                      </div>
                      <div className="space-y-2">
                        <Label>Accent Color</Label>
                        <div className="flex gap-2">
                          <Input
                            type="color"
                            value={currentValues.accent_color}
                            onChange={(e) => handleChange("accent_color", e.target.value)}
                            className="w-12 h-10 p-1 cursor-pointer"
                          />
                          <Input
                            type="text"
                            value={currentValues.accent_color}
                            onChange={(e) => handleChange("accent_color", e.target.value)}
                            className="flex-1 font-mono text-sm"
                          />
                        </div>
                        <p className="text-xs text-muted-foreground">Used for highlights</p>
                      </div>
                    </div>

                    {/* Background Style */}
                    <div className="space-y-2">
                      <Label>Background Style</Label>
                      <Select
                        value={currentValues.background_style}
                        onValueChange={(value) => handleChange("background_style", value)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {backgroundStyles.map((style) => (
                            <SelectItem key={style.value} value={style.value}>
                              {style.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Toggle Options */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <Label>Show QR Code</Label>
                          <p className="text-xs text-muted-foreground">Display verification QR code on certificate</p>
                        </div>
                        <Switch
                          checked={currentValues.show_qr_code}
                          onCheckedChange={(checked) => handleChange("show_qr_code", checked)}
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <div>
                          <Label>Show Grade</Label>
                          <p className="text-xs text-muted-foreground">Display student's grade on certificate</p>
                        </div>
                        <Switch
                          checked={currentValues.show_grade}
                          onCheckedChange={(checked) => handleChange("show_grade", checked)}
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <div>
                          <Label>Show Score</Label>
                          <p className="text-xs text-muted-foreground">Display final score percentage</p>
                        </div>
                        <Switch
                          checked={currentValues.show_score}
                          onCheckedChange={(checked) => handleChange("show_score", checked)}
                        />
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="typography" className="space-y-6">
                    <div className="space-y-2">
                      <Label>Font Family</Label>
                      <Select
                        value={currentValues.font_family}
                        onValueChange={(value) => handleChange("font_family", value)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {fontOptions.map((font) => (
                            <SelectItem key={font.value} value={font.value}>
                              {font.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground">Main font used throughout the certificate</p>
                    </div>
                  </TabsContent>

                  <TabsContent value="content" className="space-y-6">
                    <div className="space-y-2">
                      <Label>Header Text</Label>
                      <Input
                        value={currentValues.header_text}
                        onChange={(e) => handleChange("header_text", e.target.value)}
                        placeholder="Organization name"
                      />
                      <p className="text-xs text-muted-foreground">Displayed at the top of the certificate</p>
                    </div>

                    <div className="space-y-2">
                      <Label>Subheader Text</Label>
                      <Input
                        value={currentValues.subheader_text}
                        onChange={(e) => handleChange("subheader_text", e.target.value)}
                        placeholder="Certificate of Completion"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Footer Text</Label>
                      <Textarea
                        value={currentValues.footer_text}
                        onChange={(e) => handleChange("footer_text", e.target.value)}
                        placeholder="Additional text shown on the certificate"
                        rows={3}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Signature Title</Label>
                      <Input
                        value={currentValues.signature_title}
                        onChange={(e) => handleChange("signature_title", e.target.value)}
                        placeholder="Director"
                      />
                      <p className="text-xs text-muted-foreground">Title shown under the signature line</p>
                    </div>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          </div>

          {/* Preview Panel */}
          <div className="lg:col-span-1">
            <Card className="sticky top-20">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Eye className="w-5 h-5" />
                  Preview
                </CardTitle>
                <CardDescription>Live preview of certificate appearance</CardDescription>
              </CardHeader>
              <CardContent>
                <div
                  className="aspect-[297/210] rounded-lg border-2 p-4 relative overflow-hidden"
                  style={{
                    backgroundColor:
                      currentValues.background_style === "classic"
                        ? "#FDF5E6"
                        : currentValues.background_style === "modern"
                        ? "#FFFFFF"
                        : currentValues.background_style === "elegant"
                        ? "#1e3a5f"
                        : "#FFFFFF",
                    borderColor: currentValues.secondary_color,
                  }}
                >
                  {/* Corner decorations */}
                  <div
                    className="absolute top-0 left-0 w-4 h-4"
                    style={{
                      background: `linear-gradient(135deg, ${currentValues.secondary_color} 50%, transparent 50%)`,
                    }}
                  />
                  <div
                    className="absolute top-0 right-0 w-4 h-4"
                    style={{
                      background: `linear-gradient(225deg, ${currentValues.secondary_color} 50%, transparent 50%)`,
                    }}
                  />
                  <div
                    className="absolute bottom-0 left-0 w-4 h-4"
                    style={{
                      background: `linear-gradient(45deg, ${currentValues.secondary_color} 50%, transparent 50%)`,
                    }}
                  />
                  <div
                    className="absolute bottom-0 right-0 w-4 h-4"
                    style={{
                      background: `linear-gradient(315deg, ${currentValues.secondary_color} 50%, transparent 50%)`,
                    }}
                  />

                  <div className="text-center space-y-1">
                    <p
                      className="text-[6px] font-medium"
                      style={{
                        color:
                          currentValues.background_style === "elegant"
                            ? "#FFFFFF"
                            : currentValues.primary_color,
                      }}
                    >
                      {currentValues.header_text}
                    </p>
                    <p
                      className="text-[10px] font-bold"
                      style={{ color: currentValues.secondary_color }}
                    >
                      CERTIFICATE
                    </p>
                    <p
                      className="text-[5px]"
                      style={{
                        color:
                          currentValues.background_style === "elegant"
                            ? "#FFFFFF"
                            : currentValues.primary_color,
                      }}
                    >
                      {currentValues.subheader_text}
                    </p>
                    <div
                      className="w-8 h-[1px] mx-auto my-1"
                      style={{ backgroundColor: currentValues.secondary_color }}
                    />
                    <p
                      className="text-[5px]"
                      style={{
                        color:
                          currentValues.background_style === "elegant" ? "#AAAAAA" : "#666666",
                      }}
                    >
                      This is to certify that
                    </p>
                    <p
                      className="text-[8px] font-bold"
                      style={{
                        color:
                          currentValues.background_style === "elegant"
                            ? "#FFFFFF"
                            : "#333333",
                      }}
                    >
                      John Doe
                    </p>
                    <p
                      className="text-[5px]"
                      style={{
                        color:
                          currentValues.background_style === "elegant" ? "#AAAAAA" : "#666666",
                      }}
                    >
                      has successfully completed
                    </p>
                    <p
                      className="text-[6px] font-semibold"
                      style={{
                        color:
                          currentValues.background_style === "elegant"
                            ? "#FFFFFF"
                            : "#333333",
                      }}
                    >
                      Full Stack Development
                    </p>

                    {(currentValues.show_grade || currentValues.show_score) && (
                      <p
                        className="text-[5px] font-medium"
                        style={{ color: currentValues.secondary_color }}
                      >
                        {currentValues.show_grade && "Grade: A"}
                        {currentValues.show_grade && currentValues.show_score && " | "}
                        {currentValues.show_score && "Score: 92%"}
                      </p>
                    )}
                  </div>

                  {/* Signature line */}
                  <div className="absolute bottom-3 left-4 text-center">
                    <div
                      className="w-10 h-[1px] mb-[2px]"
                      style={{
                        backgroundColor:
                          currentValues.background_style === "elegant" ? "#AAAAAA" : "#999999",
                      }}
                    />
                    <p
                      className="text-[4px]"
                      style={{
                        color:
                          currentValues.background_style === "elegant" ? "#AAAAAA" : "#666666",
                      }}
                    >
                      {currentValues.signature_title}
                    </p>
                  </div>

                  {/* QR Code placeholder */}
                  {currentValues.show_qr_code && (
                    <div
                      className="absolute bottom-3 right-3 w-6 h-6 rounded border flex items-center justify-center"
                      style={{
                        borderColor: currentValues.secondary_color,
                        backgroundColor:
                          currentValues.background_style === "elegant"
                            ? "rgba(255,255,255,0.1)"
                            : "rgba(0,0,0,0.05)",
                      }}
                    >
                      <span className="text-[4px] text-muted-foreground">QR</span>
                    </div>
                  )}
                </div>
                <p className="text-xs text-muted-foreground text-center mt-3">
                  Actual certificate will be A4 landscape
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default AdminCertificateTemplates;
