import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { GraduationCap, Facebook, Twitter, Instagram, Linkedin, Mail, Phone, MapPin, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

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

const Footer = () => {
  const { toast } = useToast();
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
  const [subscriberEmail, setSubscriberEmail] = useState("");
  const [isSubscribing, setIsSubscribing] = useState(false);

  const handleSubscribe = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = subscriberEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast({ title: "Enter a valid email address", variant: "destructive" });
      return;
    }

    setIsSubscribing(true);
    const { error } = await supabase.from("promo_subscribers").insert({ email });
    if (error) {
      toast({
        title: error.code === "23505" ? "You are already subscribed" : "Subscription could not be completed",
        description: error.code === "23505" ? "We will keep you updated with NCTC offers." : error.message,
        variant: error.code === "23505" ? "default" : "destructive",
      });
    } else {
      setSubscriberEmail("");
      toast({ title: "You are subscribed", description: "We will send NCTC course offers and updates to your email." });
    }
    setIsSubscribing(false);
  };

  useEffect(() => {
    const loadInstituteInfo = async () => {
      try {
        const { data } = await supabase
          .from("payment_settings")
          .select("setting_key, setting_value")
          .in("setting_key", [
            "institute_name", "institute_email", "institute_phone1", "institute_phone2",
            "institute_address", "institute_working_days", "institute_working_hours",
            "social_facebook", "social_twitter", "social_instagram", "social_linkedin"
          ]);

        if (data && data.length > 0) {
          const newInfo = { ...instituteInfo };
          const newSocial = { ...socialLinks };
          data.forEach((item) => {
            if (item.setting_key === "institute_name" && item.setting_value) newInfo.name = item.setting_value;
            if (item.setting_key === "institute_email" && item.setting_value) newInfo.email = item.setting_value;
            if (item.setting_key === "institute_phone1" && item.setting_value) newInfo.phone1 = item.setting_value;
            if (item.setting_key === "institute_phone2" && item.setting_value) newInfo.phone2 = item.setting_value;
            if (item.setting_key === "institute_address" && item.setting_value) newInfo.address = item.setting_value;
            if (item.setting_key === "institute_working_days" && item.setting_value) newInfo.workingDays = item.setting_value;
            if (item.setting_key === "institute_working_hours" && item.setting_value) newInfo.workingHours = item.setting_value;
            if (item.setting_key === "social_facebook") newSocial.facebook = item.setting_value || "";
            if (item.setting_key === "social_twitter") newSocial.twitter = item.setting_value || "";
            if (item.setting_key === "social_instagram") newSocial.instagram = item.setting_value || "";
            if (item.setting_key === "social_linkedin") newSocial.linkedin = item.setting_value || "";
          });
          setInstituteInfo(newInfo);
          setSocialLinks(newSocial);
        }
      } catch (error) {
        console.error("Error loading institute info:", error);
      }
    };

    loadInstituteInfo();
  }, []);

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
              Empowering students with cutting-edge technology skills since 2010. 
              Your gateway to a successful IT career.
            </p>
            <div className="space-y-3 border-t border-primary-foreground/10 pt-5">
              <div>
                <h4 className="font-display font-bold">Get course updates</h4>
                <p className="mt-1 text-sm text-primary-foreground/60">Receive NCTC offers and new course announcements by email.</p>
              </div>
              <form onSubmit={handleSubscribe} className="flex flex-col gap-2 sm:flex-row">
                <Input
                  type="email"
                  value={subscriberEmail}
                  onChange={(event) => setSubscriberEmail(event.target.value)}
                  placeholder="Your email address"
                  aria-label="Email address for promotional updates"
                  required
                  className="border-primary-foreground/20 bg-primary-foreground/10 text-primary-foreground placeholder:text-primary-foreground/50"
                />
                <Button type="submit" variant="secondary" disabled={isSubscribing} className="shrink-0">
                  {isSubscribing ? "Joining..." : "Subscribe"}
                </Button>
              </form>
              <p className="text-xs text-primary-foreground/50">You can ask us to stop promotional emails at any time.</p>
            </div>
            <div className="flex gap-4">
              {[
                { Icon: Facebook, url: socialLinks.facebook, label: "Facebook" },
                { Icon: Twitter, url: socialLinks.twitter, label: "Twitter" },
                { Icon: Instagram, url: socialLinks.instagram, label: "Instagram" },
                { Icon: Linkedin, url: socialLinks.linkedin, label: "LinkedIn" },
              ].map(({ Icon, url, label }, i) => {
                // Ensure URL has protocol
                const formattedUrl = url && !url.startsWith('http') ? `https://${url}` : url;
                
                if (url && url.trim()) {
                  return (
                    <a
                      key={label}
                      href={formattedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Visit our ${label} page`}
                      onClick={(e) => {
                        e.stopPropagation();
                        window.open(formattedUrl, '_blank', 'noopener,noreferrer');
                      }}
                      className="w-10 h-10 rounded-lg bg-white/10 hover:bg-white/20 hover:scale-110 flex items-center justify-center transition-all duration-200 cursor-pointer z-10"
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
              {["About Us", "Our Courses", "Admissions", "Placements", "Gallery", "Contact"].map((link) => (
                <li key={link}>
                  <a href="#" className="text-primary-foreground/70 hover:text-primary-foreground transition-colors">
                    {link}
                  </a>
                </li>
              ))}
              <li>
                <Link to="/verify-certificate" className="text-primary-foreground/70 hover:text-primary-foreground transition-colors">
                  Verify Certificate
                </Link>
              </li>
              <li>
                <Link to="/verify-marksheet" className="text-primary-foreground/70 hover:text-primary-foreground transition-colors">
                  Verify Marksheet
                </Link>
              </li>
              <li>
                <Link to="/verify-student" className="text-primary-foreground/70 hover:text-primary-foreground transition-colors">
                  Verify Student ID
                </Link>
              </li>
              <li>
                <Link to="/verify-teacher" className="text-primary-foreground/70 hover:text-primary-foreground transition-colors">
                  Verify Teacher
                </Link>
              </li>
              <li>
                <Link to="/verify-admin" className="text-primary-foreground/70 hover:text-primary-foreground transition-colors">
                  Verify Admin
                </Link>
              </li>
            </ul>
          </div>

          {/* Courses */}
          <div>
            <h4 className="font-display font-bold text-lg mb-6">Popular Courses</h4>
            <ul className="space-y-3">
              {["Full Stack Development", "DCA", "ADCA", "Web Design", "Graphic Design", "Tally Prime"].map((course) => (
                <li key={course}>
                  <a href="#" className="text-primary-foreground/70 hover:text-primary-foreground transition-colors">
                    {course}
                  </a>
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
                <span className="text-primary-foreground/70">
                  {instituteInfo.address}
                </span>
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
            Â© {new Date().getFullYear()} {instituteInfo.name}. All rights reserved.
          </p>
          <div className="flex flex-wrap gap-6 text-sm justify-center sm:justify-end">
            <Link to="/privecy" className="text-primary-foreground/60 hover:text-primary-foreground transition-colors">
              Privacy Policy
            </Link>
            <Link to="/term" className="text-primary-foreground/60 hover:text-primary-foreground transition-colors">
              Terms of Service
            </Link>
            <Link to="/refund" className="text-primary-foreground/60 hover:text-primary-foreground transition-colors">
              Refund Policy
            </Link>
            <Link to="/cancelletion" className="text-primary-foreground/60 hover:text-primary-foreground transition-colors">
              Cancellation Policy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;

