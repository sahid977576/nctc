import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/landing/Navbar";
import PromoBanner from "@/components/landing/PromoBanner";
import HeroSection from "@/components/landing/HeroSection";
import CoursesSection from "@/components/landing/CoursesSection";
import FeaturesSection from "@/components/landing/FeaturesSection";
import CTASection from "@/components/landing/CTASection";
import Noticeboard from "@/components/landing/Noticeboard";
import Footer from "@/components/landing/Footer";
import { PublicAIAssistant, PublicAIAssistantRef } from "@/components/public/PublicAIAssistant";

interface StructuredDataSettings {
  name: string;
  email: string;
  phone1: string;
  phone2: string;
  address: string;
}

const Index = () => {
  const [settings, setSettings] = useState<StructuredDataSettings>({
    name: "NCTC - National Computer Training Centre",
    email: "sahidaktar468@gmail.com",
    phone1: "+91-7488315530",
    phone2: "",
    address: ""
  });

  useEffect(() => {
    const fetchSettings = async () => {
      const { data } = await supabase
        .from("payment_settings")
        .select("setting_key, setting_value")
        .in("setting_key", ["institute_name", "institute_email", "institute_phone1", "institute_phone2", "institute_address"]);
      
      if (data) {
        const newSettings = { ...settings };
        data.forEach(item => {
          if (item.setting_key === "institute_name") newSettings.name = item.setting_value;
          if (item.setting_key === "institute_email") newSettings.email = item.setting_value;
          if (item.setting_key === "institute_phone1") newSettings.phone1 = item.setting_value;
          if (item.setting_key === "institute_phone2") newSettings.phone2 = item.setting_value;
          if (item.setting_key === "institute_address") newSettings.address = item.setting_value;
        });
        setSettings(newSettings);
      }
    };
    fetchSettings();
  }, []);

  // Generate JSON-LD structured data
  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    "name": settings.name,
    "description": "Professional computer training institute offering DCA, ADCA, Tally, Web Design and Full Stack Development courses with certification",
    "url": "https://nctc.lovable.app",
    "logo": "https://storage.googleapis.com/gpt-engineer-file-uploads/FxU32Hzx53TxJjIY7HQx71hTwp93/uploads/1768063229744-1000121817.png",
    "email": settings.email,
    "telephone": settings.phone1,
    "address": {
      "@type": "PostalAddress",
      "streetAddress": settings.address,
      "addressCountry": "IN"
    },
    "sameAs": []
  };

  const courseSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": "Computer Training Courses",
    "description": "Professional computer courses offered by NCTC",
    "itemListElement": [
      {
        "@type": "Course",
        "@id": "https://nctc.lovable.app/courses#dca",
        "name": "DCA - Diploma in Computer Applications",
        "description": "Comprehensive diploma course covering fundamental computer applications and office productivity tools",
        "provider": {
          "@type": "Organization",
          "name": settings.name
        },
        "educationalCredentialAwarded": "Diploma Certificate"
      },
      {
        "@type": "Course",
        "@id": "https://nctc.lovable.app/courses#adca",
        "name": "ADCA - Advanced Diploma in Computer Applications",
        "description": "Advanced diploma course with in-depth training in computer applications and programming",
        "provider": {
          "@type": "Organization",
          "name": settings.name
        },
        "educationalCredentialAwarded": "Advanced Diploma Certificate"
      },
      {
        "@type": "Course",
        "@id": "https://nctc.lovable.app/courses#tally",
        "name": "Tally Prime with GST",
        "description": "Complete accounting and GST training using Tally Prime software",
        "provider": {
          "@type": "Organization",
          "name": settings.name
        },
        "educationalCredentialAwarded": "Certificate"
      },
      {
        "@type": "Course",
        "@id": "https://nctc.lovable.app/courses#webdesign",
        "name": "Web Design & Development",
        "description": "Learn HTML, CSS, JavaScript and modern web design techniques",
        "provider": {
          "@type": "Organization",
          "name": settings.name
        },
        "educationalCredentialAwarded": "Certificate"
      },
      {
        "@type": "Course",
        "@id": "https://nctc.lovable.app/courses#fullstack",
        "name": "Full Stack Web Development",
        "description": "Complete training in frontend and backend web development technologies",
        "provider": {
          "@type": "Organization",
          "name": settings.name
        },
        "educationalCredentialAwarded": "Professional Certificate"
      }
    ]
  };

  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": settings.name,
    "url": "https://nctc.lovable.app",
    "potentialAction": {
      "@type": "SearchAction",
      "target": "https://nctc.lovable.app/courses?search={search_term_string}",
      "query-input": "required name=search_term_string"
    }
  };

  useEffect(() => {
    // Add JSON-LD scripts dynamically
    const addJsonLd = (id: string, data: object) => {
      let script = document.getElementById(id) as HTMLScriptElement | null;
      if (script) {
        script.textContent = JSON.stringify(data);
      } else {
        script = document.createElement("script");
        script.id = id;
        script.type = "application/ld+json";
        script.textContent = JSON.stringify(data);
        document.head.appendChild(script);
      }
    };

    addJsonLd("org-schema", organizationSchema);
    addJsonLd("course-schema", courseSchema);
    addJsonLd("website-schema", websiteSchema);

    return () => {
      // Cleanup on unmount
      ["org-schema", "course-schema", "website-schema"].forEach(id => {
        const script = document.getElementById(id);
        if (script) script.remove();
      });
    };
  }, [settings]);

  const aiAssistantRef = useRef<PublicAIAssistantRef>(null);

  const handleOpenChat = () => {
    aiAssistantRef.current?.openChat();
  };

  // Update document title for SEO
  useEffect(() => {
    document.title = "NCTC : HOME | Professional Computer Training & Courses";
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <Navbar onOpenChat={handleOpenChat} />
      <PromoBanner />
      <main role="main">
        <HeroSection />
        <Noticeboard />
        <CoursesSection />
        <FeaturesSection />
        <CTASection />
      </main>
      <Footer />
      <PublicAIAssistant ref={aiAssistantRef} />
    </div>
  );
};

export default Index;

