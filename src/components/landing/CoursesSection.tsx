import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, Users, ArrowRight, Code, Database, Monitor, Palette, Globe, Server } from "lucide-react";

const courses = [
  {
    id: 1,
    title: "Full Stack Development",
    description: "Master frontend & backend technologies. Build complete web applications from scratch.",
    icon: Code,
    duration: "12 months",
    students: 248,
    price: 45000,
    badge: "Most Popular",
    gradient: "from-primary to-student-primary",
  },
  {
    id: 2,
    title: "DCA (Diploma in Computer Applications)",
    description: "Foundational computer skills covering MS Office, internet, and basic programming.",
    icon: Monitor,
    duration: "6 months",
    students: 520,
    price: 15000,
    badge: "Beginner Friendly",
    gradient: "from-teacher-primary to-teacher-accent",
  },
  {
    id: 3,
    title: "ADCA (Advanced Diploma)",
    description: "Advanced computer applications with programming, accounting, and web design.",
    icon: Database,
    duration: "12 months",
    students: 380,
    price: 25000,
    badge: null,
    gradient: "from-student-primary to-student-accent",
  },
  {
    id: 4,
    title: "Web Design & Development",
    description: "Create stunning websites using HTML, CSS, JavaScript, and modern frameworks.",
    icon: Globe,
    duration: "8 months",
    students: 190,
    price: 28000,
    badge: "High Demand",
    gradient: "from-warning to-destructive",
  },
  {
    id: 5,
    title: "Graphic Design",
    description: "Professional design skills with Photoshop, Illustrator, and creative tools.",
    icon: Palette,
    duration: "6 months",
    students: 145,
    price: 20000,
    badge: null,
    gradient: "from-pink-500 to-rose-500",
  },
  {
    id: 6,
    title: "Backend Development",
    description: "Server-side programming with Node.js, databases, APIs, and cloud deployment.",
    icon: Server,
    duration: "10 months",
    students: 98,
    price: 35000,
    badge: "New",
    gradient: "from-admin-secondary to-admin-primary",
  },
];

const CoursesSection = () => {
  return (
    <section className="py-24 bg-gradient-to-b from-background to-secondary/30">
      <div className="container mx-auto px-4">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-16 animate-fade-in">
          <Badge variant="secondary" className="mb-4">
            Our Courses
          </Badge>
          <h2 className="font-display text-3xl sm:text-4xl font-bold mb-4">
            Industry-Ready{" "}
            <span className="text-gradient-hero">Training Programs</span>
          </h2>
          <p className="text-muted-foreground text-lg">
            Choose from our comprehensive range of courses designed to prepare you 
            for real-world challenges and high-paying careers.
          </p>
        </div>

        {/* Course Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.map((course, index) => (
            <Card 
              key={course.id} 
              className="group relative overflow-hidden border-border/50 hover:border-primary/30 transition-all duration-300 hover:shadow-lg hover:-translate-y-1"
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <CardHeader className="pb-4">
                <div className="flex items-start justify-between mb-4">
                  <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${course.gradient} flex items-center justify-center shadow-md group-hover:scale-110 transition-transform duration-300`}>
                    <course.icon className="w-7 h-7 text-primary-foreground" />
                  </div>
                  {course.badge && (
                    <Badge variant="secondary" className="text-xs">
                      {course.badge}
                    </Badge>
                  )}
                </div>
                <h3 className="font-display font-bold text-xl group-hover:text-primary transition-colors">
                  {course.title}
                </h3>
              </CardHeader>
              <CardContent className="pb-4">
                <p className="text-muted-foreground text-sm leading-relaxed">
                  {course.description}
                </p>
                <div className="flex items-center gap-4 mt-4 text-sm">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Clock className="w-4 h-4" />
                    {course.duration}
                  </div>
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Users className="w-4 h-4" />
                    {course.students} enrolled
                  </div>
                </div>
              </CardContent>
              <CardFooter className="pt-4 border-t border-border/50 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Course Fee</p>
                  <p className="font-display font-bold text-xl">
                    ₹{course.price.toLocaleString()}
                  </p>
                </div>
                <Button size="sm" variant="outline" className="group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                  Enroll Now
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>

        {/* View All CTA */}
        <div className="text-center mt-12">
          <Button variant="heroOutline" size="lg" asChild>
            <Link to="/courses">
              View All Courses
              <ArrowRight className="w-5 h-5" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
};

export default CoursesSection;
