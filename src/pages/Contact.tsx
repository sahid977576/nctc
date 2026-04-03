import { useState, useEffect, useRef } from "react";
import Navbar from "@/components/landing/Navbar";
import Footer from "@/components/landing/Footer";
import SEOHead from "@/components/SEOHead";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { MapPin, Phone, Mail, Clock, Send, HelpCircle, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PublicAIAssistant, PublicAIAssistantRef } from "@/components/public/PublicAIAssistant";

interface ContactInfo {
  name: string;
  email: string;
  phone1: string;
  phone2: string;
  address: string;
  workingDays: string;
  workingHours: string;
}

const faqItems = [
  {
    id: "faq-1",
    question: "What courses does NCTC offer?",
    answer: "NCTC offers a wide range of computer courses including Basic Computer, DCA (Diploma in Computer Application), ADCA (Advanced Diploma in Computer Application), Tally, Programming Languages, Web Development, and more. Visit our Courses page for complete details."
  },
  {
    id: "faq-2",
    question: "How can I enroll in a course?",
    answer: "You can enroll by visiting our center in person, calling us, or registering online through our website. Click 'Join Now' on our homepage to start the online registration process."
  },
  {
    id: "faq-3",
    question: "What are the course fees?",
    answer: "Course fees vary depending on the program. We offer competitive pricing and sometimes have special offers. Contact us or check individual course pages for current fee structures."
  },
  {
    id: "faq-4",
    question: "Do you provide certificates?",
    answer: "Yes, NCTC provides government-recognized certificates upon successful completion of courses. Our certificates are verifiable online through our certificate verification system."
  },
  {
    id: "faq-5",
    question: "What is the batch timing?",
    answer: "We offer flexible batch timings including morning, afternoon, and evening batches. This allows students and working professionals to choose a convenient schedule."
  },
  {
    id: "faq-6",
    question: "Do you provide placement assistance?",
    answer: "Yes, we provide job placement assistance to our students. We have tie-ups with various companies and regularly conduct placement drives for eligible candidates."
  },
  {
    id: "faq-7",
    question: "Can I verify my certificate online?",
    answer: "Yes, all NCTC certificates can be verified online. Visit our Verify page and enter your certificate number to check authenticity."
  },
  {
    id: "faq-8",
    question: "Is there any demo class available?",
    answer: "Yes, we offer free demo classes for prospective students. Contact us to schedule a demo session for any course you're interested in."
  }
];

const Contact = () => {
  const aiAssistantRef = useRef<PublicAIAssistantRef>(null);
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
    email: "sahidaktar468@gmail.com",
    phone1: "+91 7488315530",
    phone2: "+91 3512224464",
    address: "Kumbira, Monnapara , Baishnabnagar , Malda ,  West Bengal - 732201",
    workingDays: "Monday - Saturday",
    workingHours: "9:00 AM - 6:00 PM",
  });
  const [mapEmbedUrl, setMapEmbedUrl] = useState("");

  const handleOpenChat = () => {
    aiAssistantRef.current?.openChat();
  };

  useEffect(() => {
    const loadContactInfo = async () => {
      try {
        const { data } = await supabase
          .from("payment_settings")
          .select("setting_key, setting_value")
          .in("setting_key", [
            "institute_name", "institute_email", "institute_phone1", "institute_phone2",
            "institute_address", "institute_working_days", "institute_working_hours",
            "footer_map_embed_url"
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
            if (item.setting_key === "footer_map_embed_url" && item.setting_value) setMapEmbedUrl(item.setting_value);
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

  // JSON-LD for Contact page with LocalBusiness and FAQPage schema
  const contactJsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "ContactPage",
      "name": "Contact NCTC - National Computer Training Centre",
      "description": "Contact information and inquiry form for NCTC computer training institute",
      "url": "https://nctc.lovable.app/contact",
      "mainEntity": {
        "@type": "EducationalOrganization",
        "name": "NCTC - National Computer Training Centre",
        "url": "https://nctc.lovable.app",
        "telephone": contactInfo.phone1,
        "email": contactInfo.email,
        "address": {
          "@type": "PostalAddress",
          "streetAddress": contactInfo.address,
          "addressCountry": "IN"
        },
        "openingHours": `${contactInfo.workingDays} ${contactInfo.workingHours}`
      }
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": faqItems.map(item => ({
        "@type": "Question",
        "name": item.question,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": item.answer
        }
      }))
    }
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SEOHead
        title="Contact Us - NCTC | Admissions & Course Inquiry | National Computer Training Centre"
        description="Contact NCTC for admissions, course inquiries, and support. Call +91 7488315530 or email nctcon6@gmail.com. Get answers to FAQs about DCA, ADCA, Tally courses."
        keywords="contact NCTC, computer training admission, NCTC phone number, NCTC address, computer course inquiry, NCTC email, DCA admission, ADCA admission, Tally course admission"
        canonicalPath="/contact"
        jsonLd={contactJsonLd}
      />
      <Navbar onOpenChat={handleOpenChat} />
      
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

        {/* Google Maps */}
        {mapEmbedUrl && (
          <section className="py-8">
            <div className="container mx-auto px-4">
              <div className="rounded-xl overflow-hidden border shadow-sm">
                <iframe
                  src={mapEmbedUrl}
                  width="100%"
                  height="400"
                  style={{ border: 0 }}
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  title="NCTC Location on Google Maps"
                />
              </div>
            </div>
          </section>
        )}

        {/* FAQ Section */}
        <section id="faq" className="py-16 bg-muted/30">
          <div className="container mx-auto px-4">
            <div className="text-center mb-12">
              <Badge variant="secondary" className="mb-4">
                <HelpCircle className="w-3 h-3 mr-1" />
                FAQ
              </Badge>
              <h2 className="text-3xl md:text-4xl font-bold mb-4">Frequently Asked Questions</h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                Find answers to common questions about NCTC. Can't find what you're looking for?{" "}
                <button
                  onClick={handleOpenChat}
                  className="text-primary hover:underline inline-flex items-center gap-1"
                >
                  Ask our AI Assistant <MessageCircle className="w-4 h-4" />
                </button>
              </p>
            </div>

            <div className="max-w-3xl mx-auto">
              <Accordion type="single" collapsible className="space-y-4">
                {faqItems.map((item) => (
                  <AccordionItem
                    key={item.id}
                    value={item.id}
                    className="bg-background border rounded-lg px-6"
                  >
                    <AccordionTrigger className="text-left hover:no-underline py-4">
                      <span className="font-medium">{item.question}</span>
                    </AccordionTrigger>
                    <AccordionContent className="text-muted-foreground pb-4">
                      {item.answer}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>

              <div className="mt-8 text-center">
                <p className="text-muted-foreground mb-4">Still have questions?</p>
                <Button onClick={handleOpenChat} variant="outline" className="gap-2">
                  <MessageCircle className="w-4 h-4" />
                  Chat with AI Assistant
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
      <PublicAIAssistant ref={aiAssistantRef} />
    </div>
  );
};

export default Contact;
