import { Shield, Zap, Users, Clock, Award, Headphones } from "lucide-react";

const features = [
  {
    icon: Shield,
    title: "ISO Certified",
    description: "Government recognized certification with industry-standard curriculum.",
    color: "text-primary bg-primary/10",
  },
  {
    icon: Zap,
    title: "Practical Training",
    description: "Hands-on projects and real-world case studies for effective learning.",
    color: "text-warning bg-warning/10",
  },
  {
    icon: Users,
    title: "Expert Faculty",
    description: "Industry professionals with years of teaching and practical experience.",
    color: "text-teacher-primary bg-teacher-primary/10",
  },
  {
    icon: Clock,
    title: "Flexible Timing",
    description: "Morning, evening & weekend batches to suit your schedule.",
    color: "text-student-primary bg-student-primary/10",
  },
  {
    icon: Award,
    title: "Placement Support",
    description: "Dedicated placement cell with 98% placement success rate.",
    color: "text-success bg-success/10",
  },
  {
    icon: Headphones,
    title: "24/7 Support",
    description: "Round-the-clock assistance for all your queries and concerns.",
    color: "text-destructive bg-destructive/10",
  },
];

const FeaturesSection = () => {
  return (
    <section className="py-24">
      <div className="container mx-auto px-4">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-16">
          <h2 className="font-display text-3xl sm:text-4xl font-bold mb-4">
            Why Choose{" "}
            <span className="text-gradient-admin">NCTC?</span>
          </h2>
          <p className="text-muted-foreground text-lg">
            We provide world-class education with state-of-the-art facilities 
            and a proven track record of success.
          </p>
        </div>

        {/* Features Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((feature, index) => (
            <div
              key={index}
              className="group p-6 rounded-2xl bg-card border border-border/50 hover:border-primary/20 hover:shadow-lg transition-all duration-300"
            >
              <div className={`w-14 h-14 rounded-xl ${feature.color} flex items-center justify-center mb-5 group-hover:scale-110 transition-transform duration-300`}>
                <feature.icon className="w-7 h-7" />
              </div>
              <h3 className="font-display font-bold text-xl mb-2">
                {feature.title}
              </h3>
              <p className="text-muted-foreground leading-relaxed">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FeaturesSection;
