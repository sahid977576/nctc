import Navbar from "@/components/landing/Navbar";
import Footer from "@/components/landing/Footer";
import SEOHead from "@/components/SEOHead";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

const Term = () => {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SEOHead
        title="Terms of Service - NCTC | National Computer Training Centre"
        description="Read the terms of service for using NCTC website, registration services, and educational programs."
        keywords="NCTC terms of service, terms and conditions, course terms, registration terms"
        canonicalPath="/term"
      />
      <Navbar />

      <main className="flex-1 pt-24 pb-16">
        <section className="container mx-auto px-4 max-w-4xl">
          <div className="text-center mb-10">
            <Badge variant="secondary" className="mb-4">Policy</Badge>
            <h1 className="text-3xl md:text-4xl font-bold mb-3">Terms of Service</h1>
            <p className="text-muted-foreground">Last updated: April 3, 2026</p>
          </div>

          <Card>
            <CardContent className="p-6 md:p-8 space-y-6">
              <section>
                <h2 className="text-xl font-semibold mb-2">1. Acceptance of Terms</h2>
                <p className="text-muted-foreground leading-relaxed">
                  By registering with NCTC or using this website, you agree to these terms and
                  conditions.
                </p>
              </section>

              <section>
                <h2 className="text-xl font-semibold mb-2">2. Student Responsibilities</h2>
                <p className="text-muted-foreground leading-relaxed">
                  Students must provide accurate details during registration and follow institute
                  rules for attendance, behavior, and examinations.
                </p>
              </section>

              <section>
                <h2 className="text-xl font-semibold mb-2">3. Course and Fee Policy</h2>
                <p className="text-muted-foreground leading-relaxed">
                  Course structure, duration, and fee details are defined by the institute and may
                  be updated as required for academic or administrative reasons.
                </p>
              </section>

              <section>
                <h2 className="text-xl font-semibold mb-2">4. Limitation of Liability</h2>
                <p className="text-muted-foreground leading-relaxed">
                  NCTC is not liable for losses caused by incorrect information submitted by users
                  or misuse of institute services.
                </p>
              </section>

              <section>
                <h2 className="text-xl font-semibold mb-2">5. Changes to Terms</h2>
                <p className="text-muted-foreground leading-relaxed">
                  These terms may be revised by NCTC at any time. Updated terms will be published
                  on this page.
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

export default Term;
