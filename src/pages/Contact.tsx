import { useState, useEffect } from "react";
import Navbar from "@/components/landing/Navbar";
import Footer from "@/components/landing/Footer";
import SEOHead from "@/components/SEOHead";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { MapPin, Phone, Mail, Clock, Send } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PublicAIAssistant } from "@/components/public/PublicAIAssistant";

interface ContactInfo {
  name: string;
  email: string;
  phone1: string;
  phone2: string;
  address: string;
  workingDays: string;
  workingHours: string;
}

const Contact = () => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    subject: "",
    message: "",
  });
  const [contactInfo, setContactInfo] = useState<ContactInfo>({
    name: "National Computer Training Centre",
    email: "nctcon6@gmail.com",
    phone1: "+91 7488315530",
    phone2: "+91 3512224464",
    address: "Main Road, City Center, Your City, State - 000000",
    workingDays: "Monday - Saturday",
    workingHours: "9:00 AM - 6:00 PM",
  });

  useEffect(() => {
    const loadContactInfo = async () => {
      try {
        const { data } = await supabase
          .from("payment_settings")
          .select("setting_key, setting_value")
          .in("setting_key", [
            "institute_name", "institute_email", "institute_phone1", "institute_phone2",
            "institute_address", "institute_working_days", "institute_working_hours"
          ]);

        if (data && data.length > 0) {
          const newInfo = { ...contactInfo };
          data.forEach((item) => {
            if (item.setting_key === "institute_name" && item.setting_value) newInfo.name = item.setting_value;
            if (item.setting_key === "institute_email" && item.setting_value) newInfo.email = item.setting_value;
            if (item.setting_key === "institute_phone1" && item.setting_value) newInfo.phone1 = item.setting_value;
            if (item.setting_key === "institute_phone2" && item.setting_value) newInfo.phone2 = item.setting_value;
            if (item.setting_key === "institute_address" && item.setting_value) newInfo.address = item.setting_value;
            if (item.setting_key === "institute_working_days" && item.setting_value) newInfo.workingDays = item.setting_value;
            if (item.setting_key === "institute_working_hours" && item.setting_value) newInfo.workingHours = item.setting_value;
          });
          setContactInfo(newInfo);
        }
      } catch (error) {
        console.error("Error loading contact info:", error);
      }
    };

    loadContactInfo();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      // Save to database
      const { error } = await supabase.from("contact_submissions").insert({
        name: formData.name,
        email: formData.email,
        phone: formData.phone || null,
        subject: formData.subject,
        message: formData.message,
      });

      if (error) throw error;

      // Send email notification to admin
      try {
        await supabase.functions.invoke("send-contact-notification", {
          body: {
            name: formData.name,
            email: formData.email,
            phone: formData.phone,
            subject: formData.subject,
            message: formData.message,
          },
        });
      } catch (emailError) {
        console.error("Email notification failed:", emailError);
        // Don't fail the submission if email fails
      }

      toast.success("Message sent successfully! We'll get back to you soon.");
      setFormData({ name: "", email: "", phone: "", subject: "", message: "" });
    } catch (error: any) {
      toast.error("Failed to send message. Please try again.");
      console.error("Contact form error:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SEOHead
        title="Contact Us - NCTC | National Computer Training Centre"
        description="Contact NCTC for admissions, course inquiries, and support. Call +91 7488315530 or email nctcon6@gmail.com. Visit us at our training center."
        keywords="contact NCTC, computer training admission, NCTC phone number, NCTC address, computer course inquiry, NCTC email"
        canonicalPath="/contact"
      />
      <Navbar />
      
      <main className="flex-1">
        {/* Hero Section */}
        <section className="py-16 bg-gradient-to-b from-primary/5 to-background">
          <div className="container mx-auto px-4 text-center">
            <Badge variant="secondary" className="mb-4">Contact Us</Badge>
            <h1 className="text-4xl md:text-5xl font-bold mb-6">Get In Touch</h1>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              Have questions about our courses or want to enroll? We'd love to hear from you. 
              Reach out to us using any of the methods below.
            </p>
          </div>
        </section>

        {/* Contact Info & Form */}
        <section className="py-16">
          <div className="container mx-auto px-4">
            <div className="grid lg:grid-cols-3 gap-8">
              {/* Contact Information */}
              <div className="space-y-6">
                <Card>
                  <CardContent className="p-6 flex items-start gap-4">
                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <MapPin className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-semibold mb-1">Our Location</h3>
                      <p className="text-muted-foreground text-sm">
                        {contactInfo.name}<br />
                        {contactInfo.address}
                      </p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6 flex items-start gap-4">
                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <Phone className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-semibold mb-1">Phone Number</h3>
                      <p className="text-muted-foreground text-sm">
                        <a href={`tel:${contactInfo.phone1.replace(/\s/g, '')}`} className="hover:text-primary transition-colors">
                          {contactInfo.phone1}
                        </a><br />
                        <a href={`tel:${contactInfo.phone2.replace(/\s/g, '')}`} className="hover:text-primary transition-colors">
                          {contactInfo.phone2}
                        </a>
                      </p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6 flex items-start gap-4">
                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <Mail className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-semibold mb-1">Email Address</h3>
                      <p className="text-muted-foreground text-sm">
                        <a href={`mailto:${contactInfo.email}`} className="hover:text-primary transition-colors">
                          {contactInfo.email}
                        </a>
                      </p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6 flex items-start gap-4">
                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <Clock className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-semibold mb-1">Working Hours</h3>
                      <p className="text-muted-foreground text-sm">
                        {contactInfo.workingDays}<br />
                        {contactInfo.workingHours}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Contact Form */}
              <div className="lg:col-span-2">
                <Card>
                  <CardHeader>
                    <CardTitle>Send us a Message</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleSubmit} className="space-y-6">
                      <div className="grid md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="name">Full Name *</Label>
                          <Input
                            id="name"
                            name="name"
                            value={formData.name}
                            onChange={handleChange}
                            placeholder="Your full name"
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="email">Email Address *</Label>
                          <Input
                            id="email"
                            name="email"
                            type="email"
                            value={formData.email}
                            onChange={handleChange}
                            placeholder="your@email.com"
                            required
                          />
                        </div>
                      </div>
                      
                      <div className="grid md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="phone">Phone Number</Label>
                          <Input
                            id="phone"
                            name="phone"
                            value={formData.phone}
                            onChange={handleChange}
                            placeholder="+91 98765 43210"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="subject">Subject *</Label>
                          <Input
                            id="subject"
                            name="subject"
                            value={formData.subject}
                            onChange={handleChange}
                            placeholder="How can we help?"
                            required
                          />
                        </div>
                      </div>
                      
                      <div className="space-y-2">
                        <Label htmlFor="message">Message *</Label>
                        <Textarea
                          id="message"
                          name="message"
                          value={formData.message}
                          onChange={handleChange}
                          placeholder="Write your message here..."
                          rows={5}
                          required
                        />
                      </div>
                      
                      <Button type="submit" size="lg" disabled={isSubmitting}>
                        {isSubmitting ? (
                          "Sending..."
                        ) : (
                          <>
                            Send Message
                            <Send className="w-4 h-4 ml-2" />
                          </>
                        )}
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
      <PublicAIAssistant />
    </div>
  );
};

export default Contact;