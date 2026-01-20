import { useState, useRef, useEffect } from "react";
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
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Palette, Type, FileText, Eye, Save, RotateCcw, Upload, X, Image, Plus, Trash2, Check, Copy } from "lucide-react";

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
  signature_image_url: string | null;
  background_style: string;
}

const defaultTemplateValues: Omit<CertificateTemplate, "id" | "is_default"> = {
  name: "New Template",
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
  signature_image_url: null,
  background_style: "classic",
};

const fontOptions = [
  { value: "Times", label: "Times New Roman" },
  { value: "Helvetica", label: "Helvetica" },
  { value: "Courier", label: "Courier" },
];

const backgroundStyles = [
  { value: "classic", label: "Classic (Cream with Gold)" },
  { value: "modern_blue_gold", label: "Modern Blue & Gold" },
  { value: "teal", label: "Teal/Turquoise" },
  { value: "formal_gray", label: "Formal Gray" },
  { value: "elegant", label: "Elegant (Navy with Gold)" },
  { value: "minimal", label: "Minimal (White)" },
];

const AdminCertificateTemplates = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("appearance");
  const [uploading, setUploading] = useState(false);
  const [uploadingSignature, setUploadingSignature] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const signatureInputRef = useRef<HTMLInputElement>(null);

  // Fetch all templates
  const { data: templates = [], isLoading } = useQuery({
    queryKey: ["certificate-templates"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("certificate_templates")
        .select("*")
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data as CertificateTemplate[];
    },
  });

  // Set initial selected template
  useEffect(() => {
    if (templates.length > 0 && !selectedTemplateId) {
      const defaultTemplate = templates.find(t => t.is_default);
      setSelectedTemplateId(defaultTemplate?.id || templates[0].id);
    }
  }, [templates, selectedTemplateId]);

  const selectedTemplate = templates.find(t => t.id === selectedTemplateId);
  const [formData, setFormData] = useState<Partial<CertificateTemplate>>({});

  // Reset form data when switching templates
  useEffect(() => {
    setFormData({});
  }, [selectedTemplateId]);

  // Merge template with form data for display
  const currentValues = { ...defaultTemplateValues, ...selectedTemplate, ...formData };

  // Create template mutation
  const createTemplate = useMutation({
    mutationFn: async (name: string) => {
      const { data, error } = await supabase
        .from("certificate_templates")
        .insert({
          name,
          is_default: false,
          ...defaultTemplateValues,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["certificate-templates"] });
      setSelectedTemplateId(data.id);
      setIsCreateOpen(false);
      setNewTemplateName("");
      toast({ title: "Template created!" });
    },
    onError: (error: any) => {
      toast({ title: "Error creating template", description: error.message, variant: "destructive" });
    },
  });

  // Duplicate template mutation
  const duplicateTemplate = useMutation({
    mutationFn: async (template: CertificateTemplate) => {
      const { id, is_default, ...rest } = template;
      const { data, error } = await supabase
        .from("certificate_templates")
        .insert({
          ...rest,
          name: `${template.name} (Copy)`,
          is_default: false,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["certificate-templates"] });
      setSelectedTemplateId(data.id);
      toast({ title: "Template duplicated!" });
    },
    onError: (error: any) => {
      toast({ title: "Error duplicating template", description: error.message, variant: "destructive" });
    },
  });

  // Update template mutation
  const updateTemplate = useMutation({
    mutationFn: async (updates: Partial<CertificateTemplate>) => {
      if (!selectedTemplateId) throw new Error("No template selected");
      
      const { error } = await supabase
        .from("certificate_templates")
        .update(updates)
        .eq("id", selectedTemplateId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["certificate-templates"] });
      setFormData({});
      toast({ title: "Template saved!" });
    },
    onError: (error: any) => {
      toast({ title: "Error saving template", description: error.message, variant: "destructive" });
    },
  });

  // Set as default mutation
  const setAsDefault = useMutation({
    mutationFn: async (templateId: string) => {
      // First, unset current default
      await supabase
        .from("certificate_templates")
        .update({ is_default: false })
        .eq("is_default", true);
      
      // Then set new default
      const { error } = await supabase
        .from("certificate_templates")
        .update({ is_default: true })
        .eq("id", templateId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["certificate-templates"] });
      toast({ title: "Default template updated!" });
    },
    onError: (error: any) => {
      toast({ title: "Error setting default", description: error.message, variant: "destructive" });
    },
  });

  // Delete template mutation
  const deleteTemplate = useMutation({
    mutationFn: async (templateId: string) => {
      const { error } = await supabase
        .from("certificate_templates")
        .delete()
        .eq("id", templateId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["certificate-templates"] });
      setSelectedTemplateId(null);
      toast({ title: "Template deleted!" });
    },
    onError: (error: any) => {
      toast({ title: "Error deleting template", description: error.message, variant: "destructive" });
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

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid file type", description: "Please upload an image file", variant: "destructive" });
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast({ title: "File too large", description: "Please upload an image under 2MB", variant: "destructive" });
      return;
    }

    setUploading(true);
    try {
      const fileExt = file.name.split(".").pop();
      const fileName = `logo-${selectedTemplateId}-${Date.now()}.${fileExt}`;
      const filePath = `logos/${fileName}`;

      if (selectedTemplate?.logo_url) {
        const oldPath = selectedTemplate.logo_url.split("/").pop();
        if (oldPath) {
          await supabase.storage.from("certificate-assets").remove([`logos/${oldPath}`]);
        }
      }

      const { error: uploadError } = await supabase.storage
        .from("certificate-assets")
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("certificate-assets")
        .getPublicUrl(filePath);

      handleChange("logo_url", urlData.publicUrl);
      toast({ title: "Logo uploaded!" });
    } catch (error: any) {
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleRemoveLogo = async () => {
    if (selectedTemplate?.logo_url) {
      try {
        const fileName = selectedTemplate.logo_url.split("/").pop();
        if (fileName) {
          await supabase.storage.from("certificate-assets").remove([`logos/${fileName}`]);
        }
      } catch (error) {
        console.error("Failed to delete old logo:", error);
      }
    }
    handleChange("logo_url", null);
    toast({ title: "Logo removed" });
  };

  const handleSignatureUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid file type", description: "Please upload an image file", variant: "destructive" });
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast({ title: "File too large", description: "Please upload an image under 2MB", variant: "destructive" });
      return;
    }

    setUploadingSignature(true);
    try {
      const fileExt = file.name.split(".").pop();
      const fileName = `signature-${selectedTemplateId}-${Date.now()}.${fileExt}`;
      const filePath = `signatures/${fileName}`;

      if (selectedTemplate?.signature_image_url) {
        const oldPath = selectedTemplate.signature_image_url.split("/").pop();
        if (oldPath) {
          await supabase.storage.from("certificate-assets").remove([`signatures/${oldPath}`]);
        }
      }

      const { error: uploadError } = await supabase.storage
        .from("certificate-assets")
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("certificate-assets")
        .getPublicUrl(filePath);

      handleChange("signature_image_url", urlData.publicUrl);
      toast({ title: "Signature uploaded!" });
    } catch (error: any) {
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
    } finally {
      setUploadingSignature(false);
      if (signatureInputRef.current) {
        signatureInputRef.current.value = "";
      }
    }
  };

  const handleRemoveSignature = async () => {
    if (selectedTemplate?.signature_image_url) {
      try {
        const fileName = selectedTemplate.signature_image_url.split("/").pop();
        if (fileName) {
          await supabase.storage.from("certificate-assets").remove([`signatures/${fileName}`]);
        }
      } catch (error) {
        console.error("Failed to delete old signature:", error);
      }
    }
    handleChange("signature_image_url", null);
    toast({ title: "Signature removed" });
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
            <h1 className="text-2xl font-bold text-foreground">Certificate Templates</h1>
            <p className="text-muted-foreground">Manage multiple template presets for certificates</p>
          </div>
          <div className="flex gap-2">
            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
              <DialogTrigger asChild>
                <Button variant="outline">
                  <Plus className="w-4 h-4 mr-2" />
                  New Template
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create New Template</DialogTitle>
                  <DialogDescription>Enter a name for your new certificate template</DialogDescription>
                </DialogHeader>
                <div className="py-4">
                  <Label>Template Name</Label>
                  <Input
                    value={newTemplateName}
                    onChange={(e) => setNewTemplateName(e.target.value)}
                    placeholder="e.g., Modern Blue Theme"
                    className="mt-2"
                  />
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
                  <Button 
                    onClick={() => createTemplate.mutate(newTemplateName || "New Template")}
                    disabled={createTemplate.isPending}
                  >
                    {createTemplate.isPending ? "Creating..." : "Create"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Template Selector */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Template Presets</CardTitle>
            <CardDescription>Select a template to edit or set as default</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3">
              {templates.map((template) => (
                <div
                  key={template.id}
                  onClick={() => setSelectedTemplateId(template.id)}
                  className={`relative cursor-pointer rounded-lg border-2 p-3 transition-all ${
                    selectedTemplateId === template.id
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-primary/50"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div
                      className="w-4 h-4 rounded-full"
                      style={{ backgroundColor: template.secondary_color }}
                    />
                    <span className="font-medium text-sm">{template.name}</span>
                    {template.is_default && (
                      <Badge variant="secondary" className="text-xs">Default</Badge>
                    )}
                  </div>
                  <div className="flex gap-1 mt-2">
                    <div
                      className="w-3 h-3 rounded-sm border"
                      style={{ backgroundColor: template.primary_color }}
                      title="Primary"
                    />
                    <div
                      className="w-3 h-3 rounded-sm border"
                      style={{ backgroundColor: template.secondary_color }}
                      title="Secondary"
                    />
                    <div
                      className="w-3 h-3 rounded-sm border"
                      style={{ backgroundColor: template.accent_color }}
                      title="Accent"
                    />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {selectedTemplate && (
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Settings Panel */}
            <div className="lg:col-span-2 space-y-4">
              {/* Template Actions */}
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={handleReset} disabled={!hasChanges}>
                  <RotateCcw className="w-4 h-4 mr-2" />
                  Discard
                </Button>
                <Button size="sm" onClick={handleSave} disabled={!hasChanges || updateTemplate.isPending}>
                  <Save className="w-4 h-4 mr-2" />
                  {updateTemplate.isPending ? "Saving..." : "Save"}
                </Button>
                {!selectedTemplate.is_default && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => setAsDefault.mutate(selectedTemplate.id)}
                    disabled={setAsDefault.isPending}
                  >
                    <Check className="w-4 h-4 mr-2" />
                    Set as Default
                  </Button>
                )}
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => duplicateTemplate.mutate(selectedTemplate)}
                  disabled={duplicateTemplate.isPending}
                >
                  <Copy className="w-4 h-4 mr-2" />
                  Duplicate
                </Button>
                {!selectedTemplate.is_default && (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="destructive" size="sm">
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete Template?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will permanently delete "{selectedTemplate.name}". This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => deleteTemplate.mutate(selectedTemplate.id)}>
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>Template Settings</CardTitle>
                  <CardDescription>Configure "{currentValues.name}"</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="mb-6">
                    <Label>Template Name</Label>
                    <Input
                      value={currentValues.name}
                      onChange={(e) => handleChange("name", e.target.value)}
                      className="mt-2 max-w-sm"
                    />
                  </div>

                  <Tabs value={activeTab} onValueChange={setActiveTab}>
                    <TabsList className="grid w-full grid-cols-4 mb-6">
                      <TabsTrigger value="appearance" className="gap-2">
                        <Palette className="w-4 h-4" />
                        <span className="hidden sm:inline">Appearance</span>
                      </TabsTrigger>
                      <TabsTrigger value="logo" className="gap-2">
                        <Image className="w-4 h-4" />
                        <span className="hidden sm:inline">Logo</span>
                      </TabsTrigger>
                      <TabsTrigger value="typography" className="gap-2">
                        <Type className="w-4 h-4" />
                        <span className="hidden sm:inline">Typography</span>
                      </TabsTrigger>
                      <TabsTrigger value="content" className="gap-2">
                        <FileText className="w-4 h-4" />
                        <span className="hidden sm:inline">Content</span>
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="appearance" className="space-y-6">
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
                        </div>
                      </div>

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

                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <Label>Show QR Code</Label>
                            <p className="text-xs text-muted-foreground">Display verification QR code</p>
                          </div>
                          <Switch
                            checked={currentValues.show_qr_code}
                            onCheckedChange={(checked) => handleChange("show_qr_code", checked)}
                          />
                        </div>
                        <div className="flex items-center justify-between">
                          <div>
                            <Label>Show Grade</Label>
                            <p className="text-xs text-muted-foreground">Display student's grade</p>
                          </div>
                          <Switch
                            checked={currentValues.show_grade}
                            onCheckedChange={(checked) => handleChange("show_grade", checked)}
                          />
                        </div>
                        <div className="flex items-center justify-between">
                          <div>
                            <Label>Show Score</Label>
                            <p className="text-xs text-muted-foreground">Display final score</p>
                          </div>
                          <Switch
                            checked={currentValues.show_score}
                            onCheckedChange={(checked) => handleChange("show_score", checked)}
                          />
                        </div>
                      </div>
                    </TabsContent>

                    <TabsContent value="logo" className="space-y-6">
                      {/* Organization Logo Section */}
                      <div className="space-y-4">
                        <div>
                          <Label>Organization Logo</Label>
                          <p className="text-sm text-muted-foreground mt-1">
                            Recommended size: 200x200px. Max 2MB.
                          </p>
                        </div>

                        {currentValues.logo_url ? (
                          <div className="flex items-start gap-4 p-4 rounded-lg border bg-muted/50">
                            <div className="w-24 h-24 rounded-lg border bg-background flex items-center justify-center overflow-hidden">
                              <img
                                src={currentValues.logo_url}
                                alt="Logo"
                                className="max-w-full max-h-full object-contain"
                              />
                            </div>
                            <div className="flex-1">
                              <p className="font-medium text-sm">Current Logo</p>
                              <Button
                                variant="destructive"
                                size="sm"
                                className="mt-3"
                                onClick={handleRemoveLogo}
                              >
                                <X className="w-4 h-4 mr-1" />
                                Remove
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center justify-center p-8 rounded-lg border-2 border-dashed bg-muted/30">
                            <Image className="w-12 h-12 text-muted-foreground mb-3" />
                            <p className="text-sm text-muted-foreground mb-4">No logo uploaded</p>
                            <input
                              ref={fileInputRef}
                              type="file"
                              accept="image/*"
                              onChange={handleLogoUpload}
                              className="hidden"
                            />
                            <Button
                              variant="outline"
                              onClick={() => fileInputRef.current?.click()}
                              disabled={uploading}
                            >
                              {uploading ? "Uploading..." : (
                                <>
                                  <Upload className="w-4 h-4 mr-2" />
                                  Upload Logo
                                </>
                              )}
                            </Button>
                          </div>
                        )}

                        {currentValues.logo_url && (
                          <>
                            <input
                              ref={fileInputRef}
                              type="file"
                              accept="image/*"
                              onChange={handleLogoUpload}
                              className="hidden"
                            />
                            <Button
                              variant="outline"
                              onClick={() => fileInputRef.current?.click()}
                              disabled={uploading}
                            >
                              {uploading ? "Uploading..." : (
                                <>
                                  <Upload className="w-4 h-4 mr-2" />
                                  Replace Logo
                                </>
                              )}
                            </Button>
                          </>
                        )}
                      </div>

                      {/* Signature Image Section */}
                      <div className="space-y-4 pt-6 border-t">
                        <div>
                          <Label>Director Signature</Label>
                          <p className="text-sm text-muted-foreground mt-1">
                            Upload a signature image. Recommended: transparent PNG. Max 2MB.
                          </p>
                        </div>

                        {currentValues.signature_image_url ? (
                          <div className="flex items-start gap-4 p-4 rounded-lg border bg-muted/50">
                            <div className="w-32 h-16 rounded-lg border bg-background flex items-center justify-center overflow-hidden">
                              <img
                                src={currentValues.signature_image_url}
                                alt="Signature"
                                className="max-w-full max-h-full object-contain"
                              />
                            </div>
                            <div className="flex-1">
                              <p className="font-medium text-sm">Current Signature</p>
                              <Button
                                variant="destructive"
                                size="sm"
                                className="mt-3"
                                onClick={handleRemoveSignature}
                              >
                                <X className="w-4 h-4 mr-1" />
                                Remove
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center justify-center p-8 rounded-lg border-2 border-dashed bg-muted/30">
                            <Type className="w-12 h-12 text-muted-foreground mb-3" />
                            <p className="text-sm text-muted-foreground mb-4">No signature uploaded</p>
                            <input
                              ref={signatureInputRef}
                              type="file"
                              accept="image/*"
                              onChange={handleSignatureUpload}
                              className="hidden"
                            />
                            <Button
                              variant="outline"
                              onClick={() => signatureInputRef.current?.click()}
                              disabled={uploadingSignature}
                            >
                              {uploadingSignature ? "Uploading..." : (
                                <>
                                  <Upload className="w-4 h-4 mr-2" />
                                  Upload Signature
                                </>
                              )}
                            </Button>
                          </div>
                        )}

                        {currentValues.signature_image_url && (
                          <>
                            <input
                              ref={signatureInputRef}
                              type="file"
                              accept="image/*"
                              onChange={handleSignatureUpload}
                              className="hidden"
                            />
                            <Button
                              variant="outline"
                              onClick={() => signatureInputRef.current?.click()}
                              disabled={uploadingSignature}
                            >
                              {uploadingSignature ? "Uploading..." : (
                                <>
                                  <Upload className="w-4 h-4 mr-2" />
                                  Replace Signature
                                </>
                              )}
                            </Button>
                          </>
                        )}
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
                    {/* Corners */}
                    <div className="absolute top-0 left-0 w-4 h-4" style={{ background: `linear-gradient(135deg, ${currentValues.secondary_color} 50%, transparent 50%)` }} />
                    <div className="absolute top-0 right-0 w-4 h-4" style={{ background: `linear-gradient(225deg, ${currentValues.secondary_color} 50%, transparent 50%)` }} />
                    <div className="absolute bottom-0 left-0 w-4 h-4" style={{ background: `linear-gradient(45deg, ${currentValues.secondary_color} 50%, transparent 50%)` }} />
                    <div className="absolute bottom-0 right-0 w-4 h-4" style={{ background: `linear-gradient(315deg, ${currentValues.secondary_color} 50%, transparent 50%)` }} />

                    {currentValues.logo_url && (
                      <div className="absolute top-2 left-2 w-6 h-6 rounded overflow-hidden">
                        <img src={currentValues.logo_url} alt="Logo" className="w-full h-full object-contain" />
                      </div>
                    )}

                    <div className="text-center space-y-1">
                      <p className="text-[6px] font-medium" style={{ color: currentValues.background_style === "elegant" ? "#FFFFFF" : currentValues.primary_color }}>
                        {currentValues.header_text}
                      </p>
                      <p className="text-[10px] font-bold" style={{ color: currentValues.secondary_color }}>
                        CERTIFICATE
                      </p>
                      <p className="text-[5px]" style={{ color: currentValues.background_style === "elegant" ? "#FFFFFF" : currentValues.primary_color }}>
                        {currentValues.subheader_text}
                      </p>
                      <div className="w-8 h-[1px] mx-auto my-1" style={{ backgroundColor: currentValues.secondary_color }} />
                      <p className="text-[5px]" style={{ color: currentValues.background_style === "elegant" ? "#AAAAAA" : "#666666" }}>
                        This is to certify that
                      </p>
                      <p className="text-[8px] font-bold" style={{ color: currentValues.background_style === "elegant" ? "#FFFFFF" : "#333333" }}>
                        John Doe
                      </p>
                      <p className="text-[5px]" style={{ color: currentValues.background_style === "elegant" ? "#AAAAAA" : "#666666" }}>
                        has successfully completed
                      </p>
                      <p className="text-[6px] font-semibold" style={{ color: currentValues.background_style === "elegant" ? "#FFFFFF" : "#333333" }}>
                        Full Stack Development
                      </p>
                      {(currentValues.show_grade || currentValues.show_score) && (
                        <p className="text-[5px] font-medium" style={{ color: currentValues.secondary_color }}>
                          {currentValues.show_grade && "Grade: A"}
                          {currentValues.show_grade && currentValues.show_score && " | "}
                          {currentValues.show_score && "Score: 92%"}
                        </p>
                      )}
                    </div>

                    <div className="absolute bottom-3 left-4 text-center">
                      <div className="w-10 h-[1px] mb-[2px]" style={{ backgroundColor: currentValues.background_style === "elegant" ? "#AAAAAA" : "#999999" }} />
                      <p className="text-[4px]" style={{ color: currentValues.background_style === "elegant" ? "#AAAAAA" : "#666666" }}>
                        {currentValues.signature_title}
                      </p>
                    </div>

                    {currentValues.show_qr_code && (
                      <div className="absolute bottom-3 right-3 w-6 h-6 rounded border flex items-center justify-center" style={{ borderColor: currentValues.secondary_color, backgroundColor: currentValues.background_style === "elegant" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.05)" }}>
                        <span className="text-[4px] text-muted-foreground">QR</span>
                      </div>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground text-center mt-3">
                    A4 Landscape preview
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AdminCertificateTemplates;
