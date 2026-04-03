import Navbar from "@/components/landing/Navbar";
import Footer from "@/components/landing/Footer";
import SEOHead from "@/components/SEOHead";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

const Refund = () => {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SEOHead
        title="Refund Policy - NCTC | National Computer Training Centre"
        description="Read NCTC refund policy. No refund is granted after successful registration."
        keywords="NCTC refund policy, registration refund, no refund after registration"
        canonicalPath="/refund"
      />
      <Navbar />

      <main className="flex-1 pt-24 pb-16">
        <section className="container mx-auto px-4 max-w-4xl">
          <div className="text-center mb-10">
            <Badge variant="secondary" className="mb-4">Policy</Badge>
            <h1 className="text-3xl md:text-4xl font-bold mb-3">Refund Policy</h1>
            <p className="text-muted-foreground">Last updated: April 3, 2026</p>
          </div>

          <Card>
            <CardContent className="p-6 md:p-8 space-y-6">
              <section>
                <h2 className="text-xl font-semibold mb-2">No Refund After Successful Registration</h2>
                <p className="text-muted-foreground leading-relaxed">
                  Once a student has successfully completed registration and payment for any course,
                  no refund will be granted under any circumstances.
                </p>
              </section>

              <section>
                <h2 className="text-xl font-semibold mb-2">Before Registration Completion</h2>
                <p className="text-muted-foreground leading-relaxed">
                  In case a payment issue occurs before successful registration confirmation,
                  students may contact support for review and resolution.
                </p>
              </section>

              <section>
                <h2 className="text-xl font-semibold mb-2">Contact for Payment Issues</h2>
                <p className="text-muted-foreground leading-relaxed">
                  For failed transactions or duplicate deductions, contact NCTC support with payment
                  proof for verification.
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

export default Refund;
