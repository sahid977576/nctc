import Navbar from "@/components/landing/Navbar";
import Footer from "@/components/landing/Footer";
import SEOHead from "@/components/SEOHead";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

const Privecy = () => {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SEOHead
        title="Privacy Policy - NCTC | National Computer Training Centre"
        description="Read the privacy policy of National Computer Training Centre (NCTC) and understand how we collect, use, and protect your data."
        keywords="NCTC privacy policy, data privacy, student data protection, computer institute privacy policy"
        canonicalPath="/privecy"
      />
      <Navbar />

      <main className="flex-1 pt-24 pb-16">
        <section className="container mx-auto px-4 max-w-4xl">
          <div className="text-center mb-10">
            <Badge variant="secondary" className="mb-4">Policy</Badge>
            <h1 className="text-3xl md:text-4xl font-bold mb-3">Privacy Policy</h1>
            <p className="text-muted-foreground">Last updated: April 3, 2026</p>
          </div>

          <Card>
            <CardContent className="p-6 md:p-8 space-y-6">
              <section>
                <h2 className="text-xl font-semibold mb-2">1. Information We Collect</h2>
                <p className="text-muted-foreground leading-relaxed">
                  We may collect personal details such as your name, phone number, email address,
                  course details, payment information, and other registration-related data.
                </p>
              </section>

              <section>
                <h2 className="text-xl font-semibold mb-2">2. How We Use Your Information</h2>
                <p className="text-muted-foreground leading-relaxed">
                  Your information is used for student registration, course delivery, communication,
                  payment processing, and administrative support.
                </p>
              </section>

              <section>
                <h2 className="text-xl font-semibold mb-2">3. Data Protection</h2>
                <p className="text-muted-foreground leading-relaxed">
                  We take reasonable steps to protect your data from unauthorized access, misuse,
                  or disclosure.
                </p>
              </section>

              <section>
                <h2 className="text-xl font-semibold mb-2">4. Third-Party Services</h2>
                <p className="text-muted-foreground leading-relaxed">
                  Some services, such as payment gateways or communication tools, may be managed
                  by trusted third parties with their own privacy standards.
                </p>
              </section>

              <section>
                <h2 className="text-xl font-semibold mb-2">5. Contact</h2>
                <p className="text-muted-foreground leading-relaxed">
                  For privacy-related questions, please contact NCTC support through the official
                  contact page.
                </p>
              </section>
            </CardContent>
          </Card>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default Privecy;
