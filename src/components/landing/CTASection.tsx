import { forwardRef } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowRight, Sparkles } from "lucide-react";

const CTASection = forwardRef<HTMLElement>((_, ref) => {
  return (
    <section ref={ref} className="py-24">
      <div className="container mx-auto px-4">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-hero p-12 lg:p-16">
          {/* Background Pattern */}
          <div className="absolute inset-0 bg-[linear-gradient(45deg,transparent_25%,hsl(0_0%_100%/0.05)_25%,hsl(0_0%_100%/0.05)_50%,transparent_50%,transparent_75%,hsl(0_0%_100%/0.05)_75%)] bg-[size:60px_60px]" />
          
          {/* Floating Elements */}
          <div className="absolute top-10 right-10 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute bottom-10 left-10 w-32 h-32 rounded-full bg-white/10 blur-2xl" />

          <div className="relative z-10 max-w-3xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 text-primary-foreground text-sm font-medium mb-6">
              <Sparkles className="w-4 h-4" />
              Limited Time Offer - 20% Off
            </div>

            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-primary-foreground mb-6">
              Start Your Journey to Success Today
            </h2>

            <p className="text-primary-foreground/80 text-lg mb-8 max-w-2xl mx-auto">
              Join our next batch and transform your career with industry-ready skills. 
              Admissions are now open for January 2025 intake.
            </p>

            <div className="flex flex-wrap justify-center gap-4">
              <Button 
                size="xl" 
                className="bg-white text-primary hover:bg-white/90 shadow-lg"
                asChild
              >
                <Link to="/register">
                  Apply Now - It's Free
                  <ArrowRight className="w-5 h-5" />
                </Link>
              </Button>
              <Button 
                size="xl" 
                variant="outline" 
                className="border-2 border-white text-white hover:bg-white/10 bg-transparent"
              >
                Talk to Counselor
              </Button>
            </div>

            <p className="text-primary-foreground/60 text-sm mt-6">
              No credit card required • Free career counseling • 100% money-back guarantee
            </p>
          </div>
        </div>
      </div>
    </section>
  );
});

CTASection.displayName = "CTASection";

export default CTASection;
