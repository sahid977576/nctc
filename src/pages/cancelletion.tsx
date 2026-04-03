import Navbar from "@/components/landing/Navbar";
import Footer from "@/components/landing/Footer";
import SEOHead from "@/components/SEOHead";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

const Cancelletion = () => {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SEOHead
        title="Cancellation Policy - NCTC | National Computer Training Centre"
        description="Read NCTC cancellation policy. No cancellation is permitted after registration."
        keywords="NCTC cancellation policy, no cancellation policy, registration cancellation rules"
        canonicalPath="/cancelletion"
      />
      <Navbar />

      <main className="flex-1 pt-24 pb-16">
        <section className="container mx-auto px-4 max-w-4xl">
          <div className="text-center mb-10">
            <Badge variant="secondary" className="mb-4">Policy</Badge>
            <h1 className="text-3xl md:text-4xl font-bold mb-3">Cancellation Policy</h1>
            <p className="text-muted-foreground">Last updated: April 3, 2026</p>
          </div>

          <Card>
            <CardContent className="p-6 md:p-8 space-y-6">
              <section>
                <h2 className="text-xl font-semibold mb-2">No Cancellation Permitted</h2>
                <p className="text-muted-foreground leading-relaxed">
                  After successful registration, cancellation of admission, course seat, or service
                  is not permitted.
                </p>
              </section>

              <section>
                <h2 className="text-xl font-semibold mb-2">Batch and Course Allocation</h2>
                <p className="text-muted-foreground leading-relaxed">
                  Once the student is assigned to a batch or course, the seat is reserved and
                  cannot be canceled.
                </p>
              </section>

              <section>
                <h2 className="text-xl font-semibold mb-2">Support Contact</h2>
                <p className="text-muted-foreground leading-relaxed">
                  If you face technical issues during registration, contact support immediately
                  before registration is finalized.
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

export default Cancelletion;
