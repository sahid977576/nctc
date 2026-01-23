import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowRight, Play, Users, BookOpen, Award } from "lucide-react";

const HeroSection = () => {
  return (
    <section className="relative min-h-screen flex items-center pt-16 overflow-hidden">
      {/* Background Elements */}
      <div className="absolute inset-0 bg-gradient-to-br from-background via-background to-primary/5" />
      <div className="absolute top-1/4 -right-1/4 w-[600px] h-[600px] rounded-full bg-gradient-to-br from-primary/10 to-student-accent/10 blur-3xl animate-pulse-slow" />
      <div className="absolute bottom-1/4 -left-1/4 w-[400px] h-[400px] rounded-full bg-gradient-to-br from-teacher-primary/10 to-primary/5 blur-3xl animate-pulse-slow" />
      
      {/* Grid Pattern */}
      <div className="absolute inset-0 bg-[linear-gradient(hsl(var(--border)/0.3)_1px,transparent_1px),linear-gradient(90deg,hsl(var(--border)/0.3)_1px,transparent_1px)] bg-[size:60px_60px] [mask-image:radial-gradient(ellipse_50%_50%_at_50%_50%,black_40%,transparent_100%)]" />

      <div className="container mx-auto px-4 relative z-10">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Left Content */}
          <div className="space-y-8 animate-fade-in">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-sm font-medium text-primary">
              <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
              Admissions Open for 2025
            </div>
            
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-tight">
              Shape Your{" "}
              <span className="text-gradient-hero">Digital Future</span>{" "}
              With Expert Training
            </h1>
            
            <p className="text-lg text-muted-foreground max-w-xl leading-relaxed">
              Join thousands of students at National Computer Training Centre. 
              Master cutting-edge skills in Full Stack Development, DCA, ADCA, 
              and more with industry-recognized certifications.
            </p>

            <div className="flex flex-wrap gap-4">
              <Button variant="hero" size="xl" asChild>
                <Link to="/register">
                  Start Learning Today
                  <ArrowRight className="w-5 h-5" />
                </Link>
              </Button>
              <Button variant="heroOutline" size="xl" asChild>
                <Link to="/contact">
                  <Play className="w-5 h-5" />
                  Book Free Demo
                </Link>
              </Button>
            </div>

            {/* Stats */}
            <div className="flex flex-wrap gap-8 pt-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                  <Users className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold font-display">5000+</p>
                  <p className="text-sm text-muted-foreground">Students Trained</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-teacher-primary/10 flex items-center justify-center">
                  <BookOpen className="w-6 h-6 text-teacher-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold font-display">25+</p>
                  <p className="text-sm text-muted-foreground">Courses Available</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-student-primary/10 flex items-center justify-center">
                  <Award className="w-6 h-6 text-student-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold font-display">98%</p>
                  <p className="text-sm text-muted-foreground">Placement Rate</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Content - Hero Visual */}
          <div className="relative hidden lg:block">
            <div className="relative z-10 animate-float">
              {/* Main Card */}
              <div className="bg-card rounded-3xl shadow-xl border border-border/50 p-8 backdrop-blur-sm">
                <div className="flex items-center gap-4 mb-6">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-hero flex items-center justify-center">
                    <BookOpen className="w-8 h-8 text-primary-foreground" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-xl">Full Stack Development</h3>
                    <p className="text-muted-foreground">Most Popular Course</p>
                  </div>
                </div>
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Progress</span>
                    <span className="font-medium">68%</span>
                  </div>
                  <div className="h-2 rounded-full bg-secondary overflow-hidden">
                    <div className="h-full w-[68%] rounded-full bg-gradient-hero" />
                  </div>
                  <div className="flex items-center gap-4 pt-4">
                    <div className="flex -space-x-2">
                      {[1, 2, 3, 4].map((i) => (
                        <div
                          key={i}
                          className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-student-accent border-2 border-card"
                        />
                      ))}
                    </div>
                    <span className="text-sm text-muted-foreground">+248 enrolled</span>
                  </div>
                </div>
              </div>

              {/* Floating Badge */}
              <div className="absolute -top-4 -right-4 px-4 py-2 rounded-xl bg-success text-success-foreground font-medium text-sm shadow-lg">
                ✓ ISO Certified
              </div>

              {/* Bottom Card */}
              <div className="absolute -bottom-8 -left-8 bg-card rounded-2xl shadow-lg border border-border/50 p-4 backdrop-blur-sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-warning/10 flex items-center justify-center">
                    <Award className="w-5 h-5 text-warning" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm">Certificate Ready!</p>
                    <p className="text-xs text-muted-foreground">Industry Recognized</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
