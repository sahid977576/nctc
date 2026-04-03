import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { GraduationCap, Facebook, Twitter, Instagram, Linkedin, Mail, Phone, MapPin, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface InstituteInfo {
  name: string;
  email: string;
  phone1: string;
  phone2: string;
  address: string;
  workingDays: string;
  workingHours: string;
}

interface SocialLinks {
  facebook: string;
  twitter: string;
  instagram: string;
  linkedin: string;
}

interface FooterLink {
  id: string;
  name: string;
  url: string;
}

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

const defaultPopularCourses: FooterLink[] = [
  { id: "1", name: "Full Stack Development", url: "/courses" },
  { id: "2", name: "DCA", url: "/courses" },
  { id: "3", name: "ADCA", url: "/courses" },
  { id: "4", name: "Web Design", url: "/courses" },
  { id: "5", name: "Graphic Design", url: "/courses" },
  { id: "6", name: "Tally Prime", url: "/courses" },
];

const Footer = () => {
  const [instituteInfo, setInstituteInfo] = useState<InstituteInfo>({
    name: "National Computer Training Centre",
    email: "sahidaktar468@gmail.com",
    phone1: "+91 7488315530",
    phone2: "+91 3512224464",
    address: "Kumbira, Monnapara , Baishnabnagar , Malda ,  West Bengal - 732201",
    workingDays: "Monday - Saturday",
    workingHours: "9:00 AM - 6:00 PM",
  });

  const [socialLinks, setSocialLinks] = useState<SocialLinks>({
    facebook: "",
    twitter: "",
    instagram: "",
    linkedin: "",
  });

  const [footerDescription, setFooterDescription] = useState(
    "Empowering students with cutting-edge technology skills since 2010. Your gateway to a successful IT career."
  );
  const [copyrightText, setCopyrightText] = useState("");
  const [quickLinks, setQuickLinks] = useState<FooterLink[]>(defaultQuickLinks);
  const [popularCourses, setPopularCourses] = useState<FooterLink[]>(defaultPopularCourses);

  useEffect(() => {
    const loadFooterData = async () => {
      try {
        const { data } = await supabase
          .from("payment_settings")
          .select("setting_key, setting_value")
          .in("setting_key", [
            "institute_name", "institute_email", "institute_phone1", "institute_phone2",
            "institute_address", "institute_working_days", "institute_working_hours",
            "social_facebook", "social_twitter", "social_instagram", "social_linkedin",
            "footer_description", "footer_copyright", "footer_quick_links", "footer_popular_courses"
          ]);

        if (data && data.length > 0) {
          const newInfo = { ...instituteInfo };
          const newSocial = { ...socialLinks };
          data.forEach((item) => {
            switch (item.setting_key) {
              case "institute_name": if (item.setting_value) newInfo.name = item.setting_value; break;
              case "institute_email": if (item.setting_value) newInfo.email = item.setting_value; break;
              case "institute_phone1": if (item.setting_value) newInfo.phone1 = item.setting_value; break;
              case "institute_phone2": if (item.setting_value) newInfo.phone2 = item.setting_value; break;
              case "institute_address": if (item.setting_value) newInfo.address = item.setting_value; break;
              case "institute_working_days": if (item.setting_value) newInfo.workingDays = item.setting_value; break;
              case "institute_working_hours": if (item.setting_value) newInfo.workingHours = item.setting_value; break;
              case "social_facebook": newSocial.facebook = item.setting_value || ""; break;
              case "social_twitter": newSocial.twitter = item.setting_value || ""; break;
              case "social_instagram": newSocial.instagram = item.setting_value || ""; break;
              case "social_linkedin": newSocial.linkedin = item.setting_value || ""; break;
              case "footer_description": if (item.setting_value) setFooterDescription(item.setting_value); break;
              case "footer_copyright": if (item.setting_value) setCopyrightText(item.setting_value); break;
              case "footer_quick_links":
                try { setQuickLinks(JSON.parse(item.setting_value)); } catch {}
                break;
              case "footer_popular_courses":
                try { setPopularCourses(JSON.parse(item.setting_value)); } catch {}
                break;
            }
          });
          setInstituteInfo(newInfo);
          setSocialLinks(newSocial);
        }
      } catch (error) {
        console.error("Error loading footer data:", error);
      }
    };

    loadFooterData();
  }, []);

  const isExternal = (url: string) => url.startsWith("http");

  return (
    <footer className="bg-admin-bg text-primary-foreground">
      <div className="container mx-auto px-4 py-16">
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-12">
          {/* Brand */}
          <div className="space-y-6">
            <Link to="/" className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-gradient-hero flex items-center justify-center">
                <GraduationCap className="w-7 h-7 text-primary-foreground" />
              </div>
              <div>
                <span className="font-display font-bold text-xl">NCTC</span>
                <p className="text-xs text-primary-foreground/60">{instituteInfo.name}</p>
              </div>
            </Link>
            <p className="text-primary-foreground/70 leading-relaxed">
              {footerDescription}
            </p>
            <div className="flex gap-4">
              {[
                { Icon: Facebook, url: socialLinks.facebook, label: "Facebook" },
                { Icon: Twitter, url: socialLinks.twitter, label: "Twitter" },
                { Icon: Instagram, url: socialLinks.instagram, label: "Instagram" },
                { Icon: Linkedin, url: socialLinks.linkedin, label: "LinkedIn" },
              ].map(({ Icon, url, label }) => {
                const formattedUrl = url && !url.startsWith('http') ? `https://${url}` : url;
                if (url && url.trim()) {
                  return (
                    <a
                      key={label}
                      href={formattedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Visit our ${label} page`}
                      className="w-10 h-10 rounded-lg bg-white/10 hover:bg-white/20 hover:scale-110 flex items-center justify-center transition-all duration-200 cursor-pointer"
                    >
                      <Icon className="w-5 h-5" />
                    </a>
                  );
                }
                return (
                  <span
                    key={label}
                    className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center opacity-50 cursor-not-allowed"
                    title={`${label} not configured`}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                );
              })}
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="font-display font-bold text-lg mb-6">Quick Links</h4>
            <ul className="space-y-3">
              {quickLinks.filter(l => l.name.trim()).map((link) => (
                <li key={link.id}>
                  {isExternal(link.url) ? (
                    <a href={link.url} target="_blank" rel="noopener noreferrer" className="text-primary-foreground/70 hover:text-primary-foreground transition-colors">
                      {link.name}
                    </a>
                  ) : (
                    <Link to={link.url || "#"} className="text-primary-foreground/70 hover:text-primary-foreground transition-colors">
                      {link.name}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Popular Courses */}
          <div>
            <h4 className="font-display font-bold text-lg mb-6">Popular Courses</h4>
            <ul className="space-y-3">
              {popularCourses.filter(c => c.name.trim()).map((course) => (
                <li key={course.id}>
                  {isExternal(course.url) ? (
                    <a href={course.url} target="_blank" rel="noopener noreferrer" className="text-primary-foreground/70 hover:text-primary-foreground transition-colors">
                      {course.name}
                    </a>
                  ) : (
                    <Link to={course.url || "/courses"} className="text-primary-foreground/70 hover:text-primary-foreground transition-colors">
                      {course.name}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="font-display font-bold text-lg mb-6">Contact Us</h4>
            <ul className="space-y-4">
              <li className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-primary mt-0.5 shrink-0" />
                <span className="text-primary-foreground/70">{instituteInfo.address}</span>
              </li>
              <li className="flex items-center gap-3">
                <Phone className="w-5 h-5 text-primary shrink-0" />
                <div className="text-primary-foreground/70">
                  <a href={`tel:${instituteInfo.phone1.replace(/\s/g, '')}`} className="hover:text-primary-foreground transition-colors block">
                    {instituteInfo.phone1}
                  </a>
                  <a href={`tel:${instituteInfo.phone2.replace(/\s/g, '')}`} className="hover:text-primary-foreground transition-colors block">
                    {instituteInfo.phone2}
                  </a>
                </div>
              </li>
              <li className="flex items-center gap-3">
                <Mail className="w-5 h-5 text-primary shrink-0" />
                <a href={`mailto:${instituteInfo.email}`} className="text-primary-foreground/70 hover:text-primary-foreground transition-colors">
                  {instituteInfo.email}
                </a>
              </li>
              <li className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-primary mt-0.5 shrink-0" />
                <span className="text-primary-foreground/70">
                  {instituteInfo.workingDays}<br />
                  {instituteInfo.workingHours}
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-white/10 mt-12 pt-8 flex flex-col sm:flex-row justify-between items-center gap-4">
          <p className="text-primary-foreground/60 text-sm">
            {copyrightText || `© ${new Date().getFullYear()} ${instituteInfo.name}. All rights reserved.`}
          </p>
          <div className="flex gap-6 text-sm">
            <a href="#" className="text-primary-foreground/60 hover:text-primary-foreground transition-colors">
              Privacy Policy
            </a>
            <a href="#" className="text-primary-foreground/60 hover:text-primary-foreground transition-colors">
              Terms of Service
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
