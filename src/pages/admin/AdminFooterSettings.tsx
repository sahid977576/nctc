import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Plus, Trash2, GripVertical, Link2, BookOpen, MapPin, Phone, Mail, Clock, FileText, Save } from "lucide-react";

interface FooterLink {
  id: string;
  name: string;
  url: string;
}

interface PopularCourse {
  id: string;
  name: string;
  url: string;
}

const generateId = () => Math.random().toString(36).substr(2, 9);

const defaultQuickLinks: FooterLink[] = [
  { id: "1", name: "About Us", url: "/about" },
  { id: "2", name: "Our Courses", url: "/courses" },
  { id: "3", name: "Contact", url: "/contact" },
  { id: "4", name: "Verify Certificate", url: "/verify-certificate" },
  { id: "5", name: "Verify Marksheet", url: "/verify-marksheet" },
  { id: "6", name: "Verify Student ID", url: "/verify-student" },
  { id: "7", name: "Verify Teacher", url: "/verify-teacher" },
  { id: "8", name: "Verify Admin", url: "/verify-admin" },
];

const defaultPopularCourses: PopularCourse[] = [
  { id: "1", name: "Full Stack Development", url: "/courses" },
  { id: "2", name: "DCA", url: "/courses" },
  { id: "3", name: "ADCA", url: "/courses" },
  { id: "4", name: "Web Design", url: "/courses" },
  { id: "5", name: "Graphic Design", url: "/courses" },
  { id: "6", name: "Tally Prime", url: "/courses" },
];

const AdminFooterSettings = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Contact info
  const [contactInfo, setContactInfo] = useState({
    name: "National Computer Training Centre",
    email: "nctcon6@gmail.com",
    phone1: "+91 7488315530",
    phone2: "+91 3512224464",
    address: "Main Road, City Center, Your City, State - 000000",
    workingDays: "Monday - Saturday",
    workingHours: "9:00 AM - 6:00 PM",
  });

  // Footer description
  const [footerDescription, setFooterDescription] = useState(
    "Empowering students with cutting-edge technology skills since 2010. Your gateway to a successful IT career."
  );

  // Footer copyright text
  const [copyrightText, setCopyrightText] = useState("");

  // Quick links
  const [quickLinks, setQuickLinks] = useState<FooterLink[]>(defaultQuickLinks);

  // Popular courses
  const [popularCourses, setPopularCourses] = useState<PopularCourse[]>(defaultPopularCourses);

  // Google Maps embed URL
  const [mapEmbedUrl, setMapEmbedUrl] = useState("");

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setIsLoading(true);
    try {
      const { data } = await supabase
        .from("payment_settings")
        .select("setting_key, setting_value")
        .in("setting_key", [
          "institute_name", "institute_email", "institute_phone1", "institute_phone2",
          "institute_address", "institute_working_days", "institute_working_hours",
          "footer_description", "footer_copyright", "footer_quick_links",
          "footer_popular_courses", "footer_map_embed_url"
        ]);

      if (data) {
        const info = { ...contactInfo };
        data.forEach((item) => {
          switch (item.setting_key) {
            case "institute_name": if (item.setting_value) info.name = item.setting_value; break;
            case "institute_email": if (item.setting_value) info.email = item.setting_value; break;
            case "institute_phone1": if (item.setting_value) info.phone1 = item.setting_value; break;
            case "institute_phone2": if (item.setting_value) info.phone2 = item.setting_value; break;
            case "institute_address": if (item.setting_value) info.address = item.setting_value; break;
            case "institute_working_days": if (item.setting_value) info.workingDays = item.setting_value; break;
            case "institute_working_hours": if (item.setting_value) info.workingHours = item.setting_value; break;
            case "footer_description": if (item.setting_value) setFooterDescription(item.setting_value); break;
            case "footer_copyright": if (item.setting_value) setCopyrightText(item.setting_value); break;
            case "footer_map_embed_url": if (item.setting_value) setMapEmbedUrl(item.setting_value); break;
            case "footer_quick_links":
              try { setQuickLinks(JSON.parse(item.setting_value)); } catch {}
              break;
            case "footer_popular_courses":
              try { setPopularCourses(JSON.parse(item.setting_value)); } catch {}
              break;
          }
        });
        setContactInfo(info);
      }
    } catch (error) {
      console.error("Error loading footer settings:", error);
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
      await supabase.from("payment_settings").update({ setting_value: value }).eq("setting_key", key);
    } else {
      await supabase.from("payment_settings").insert({ setting_key: key, setting_value: value });
    }
  };

  const handleSaveAll = async () => {
    setIsSaving(true);
    try {
      await Promise.all([
        saveSetting("institute_name", contactInfo.name),
        saveSetting("institute_email", contactInfo.email),
        saveSetting("institute_phone1", contactInfo.phone1),
        saveSetting("institute_phone2", contactInfo.phone2),
        saveSetting("institute_address", contactInfo.address),
        saveSetting("institute_working_days", contactInfo.workingDays),
        saveSetting("institute_working_hours", contactInfo.workingHours),
        saveSetting("footer_description", footerDescription),
        saveSetting("footer_copyright", copyrightText),
        saveSetting("footer_quick_links", JSON.stringify(quickLinks)),
        saveSetting("footer_popular_courses", JSON.stringify(popularCourses)),
        saveSetting("footer_map_embed_url", mapEmbedUrl),
      ]);

      toast({ title: "Settings saved!", description: "Footer & contact settings updated successfully." });
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  // Quick link handlers
  const addQuickLink = () => setQuickLinks([...quickLinks, { id: generateId(), name: "", url: "" }]);
  const removeQuickLink = (id: string) => setQuickLinks(quickLinks.filter(l => l.id !== id));
  const updateQuickLink = (id: string, field: "name" | "url", value: string) => {
    setQuickLinks(quickLinks.map(l => l.id === id ? { ...l, [field]: value } : l));
  };

  // Popular course handlers
  const addPopularCourse = () => setPopularCourses([...popularCourses, { id: generateId(), name: "", url: "/courses" }]);
  const removePopularCourse = (id: string) => setPopularCourses(popularCourses.filter(c => c.id !== id));
  const updatePopularCourse = (id: string, field: "name" | "url", value: string) => {
    setPopularCourses(popularCourses.map(c => c.id === id ? { ...c, [field]: value } : c));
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
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-display font-bold">Footer & Contact Settings</h1>
            <p className="text-muted-foreground">Manage footer content, contact info, quick links, and more</p>
          </div>
          <Button onClick={handleSaveAll} disabled={isSaving} size="lg">
            {isSaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            Save All Changes
          </Button>
        </div>

        {/* Contact Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="w-5 h-5" />
              Contact Information
            </CardTitle>
            <CardDescription>This info appears on the footer, contact page, and verification pages</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Institute Name</Label>
                <Input value={contactInfo.name} onChange={(e) => setContactInfo({ ...contactInfo, name: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-2"><Mail className="w-4 h-4" /> Email</Label>
                <Input value={contactInfo.email} onChange={(e) => setContactInfo({ ...contactInfo, email: e.target.value })} />
              </div>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="flex items-center gap-2"><Phone className="w-4 h-4" /> Phone 1</Label>
                <Input value={contactInfo.phone1} onChange={(e) => setContactInfo({ ...contactInfo, phone1: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-2"><Phone className="w-4 h-4" /> Phone 2</Label>
                <Input value={contactInfo.phone2} onChange={(e) => setContactInfo({ ...contactInfo, phone2: e.target.value })} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Full Address</Label>
              <Textarea
                value={contactInfo.address}
                onChange={(e) => setContactInfo({ ...contactInfo, address: e.target.value })}
                placeholder="Enter complete address with city, state, pincode"
                rows={2}
              />
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="flex items-center gap-2"><Clock className="w-4 h-4" /> Working Days</Label>
                <Input value={contactInfo.workingDays} onChange={(e) => setContactInfo({ ...contactInfo, workingDays: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-2"><Clock className="w-4 h-4" /> Working Hours</Label>
                <Input value={contactInfo.workingHours} onChange={(e) => setContactInfo({ ...contactInfo, workingHours: e.target.value })} />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Footer Description & Copyright */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5" />
              Footer Text
            </CardTitle>
            <CardDescription>Footer description and copyright text</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Footer Description</Label>
              <Textarea
                value={footerDescription}
                onChange={(e) => setFooterDescription(e.target.value)}
                placeholder="Short description about your institute shown in footer"
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label>Custom Copyright Text (leave empty for default)</Label>
              <Input
                value={copyrightText}
                onChange={(e) => setCopyrightText(e.target.value)}
                placeholder="e.g. © 2025 NCTC. All rights reserved."
              />
              <p className="text-xs text-muted-foreground">Default: © {new Date().getFullYear()} [Institute Name]. All rights reserved.</p>
            </div>
          </CardContent>
        </Card>

        {/* Google Maps */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="w-5 h-5" />
              Google Maps Embed
            </CardTitle>
            <CardDescription>Paste your Google Maps embed URL for the contact page map</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Google Maps Embed URL</Label>
              <Input
                value={mapEmbedUrl}
                onChange={(e) => setMapEmbedUrl(e.target.value)}
                placeholder="https://www.google.com/maps/embed?pb=..."
              />
              <p className="text-xs text-muted-foreground">Go to Google Maps → Search your location → Share → Embed a map → Copy the src URL</p>
            </div>
            {mapEmbedUrl && (
              <div className="rounded-lg overflow-hidden border">
                <iframe src={mapEmbedUrl} width="100%" height="200" style={{ border: 0 }} allowFullScreen loading="lazy" />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Links */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Link2 className="w-5 h-5" />
              Quick Links
            </CardTitle>
            <CardDescription>Manage the quick links shown in the footer</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {quickLinks.map((link, index) => (
              <div key={link.id} className="flex items-center gap-3">
                <GripVertical className="w-4 h-4 text-muted-foreground shrink-0" />
                <span className="text-sm text-muted-foreground w-6">{index + 1}.</span>
                <Input
                  value={link.name}
                  onChange={(e) => updateQuickLink(link.id, "name", e.target.value)}
                  placeholder="Link Name"
                  className="flex-1"
                />
                <Input
                  value={link.url}
                  onChange={(e) => updateQuickLink(link.id, "url", e.target.value)}
                  placeholder="/path or https://..."
                  className="flex-1"
                />
                <Button variant="ghost" size="icon" onClick={() => removeQuickLink(link.id)} className="shrink-0 text-destructive hover:text-destructive">
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}
            <Button variant="outline" onClick={addQuickLink} className="w-full">
              <Plus className="w-4 h-4 mr-2" /> Add Quick Link
            </Button>
          </CardContent>
        </Card>

        {/* Popular Courses */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="w-5 h-5" />
              Popular Courses
            </CardTitle>
            <CardDescription>Manage the popular courses list shown in the footer</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {popularCourses.map((course, index) => (
              <div key={course.id} className="flex items-center gap-3">
                <GripVertical className="w-4 h-4 text-muted-foreground shrink-0" />
                <span className="text-sm text-muted-foreground w-6">{index + 1}.</span>
                <Input
                  value={course.name}
                  onChange={(e) => updatePopularCourse(course.id, "name", e.target.value)}
                  placeholder="Course Name"
                  className="flex-1"
                />
                <Input
                  value={course.url}
                  onChange={(e) => updatePopularCourse(course.id, "url", e.target.value)}
                  placeholder="/courses or custom URL"
                  className="flex-1"
                />
                <Button variant="ghost" size="icon" onClick={() => removePopularCourse(course.id)} className="shrink-0 text-destructive hover:text-destructive">
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}
            <Button variant="outline" onClick={addPopularCourse} className="w-full">
              <Plus className="w-4 h-4 mr-2" /> Add Course
            </Button>
          </CardContent>
        </Card>

        {/* Bottom save button */}
        <div className="flex justify-end">
          <Button onClick={handleSaveAll} disabled={isSaving} size="lg">
            {isSaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            Save All Changes
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default AdminFooterSettings;
