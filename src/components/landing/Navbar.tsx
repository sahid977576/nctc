import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Menu, X, Shield, MessageCircle, Ticket, GraduationCap } from "lucide-react";
import nctcLogo from "@/assets/nctc-logo.png";

interface NavbarProps {
  onOpenChat?: () => void;
}

const Navbar = ({ onOpenChat }: NavbarProps) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 glass border-b border-border/50">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 group" aria-label="NCTC Home">
            <img 
              src={nctcLogo} 
              alt="NCTC Logo" 
              className="w-10 h-10 rounded-xl object-cover shadow-md group-hover:shadow-glow transition-shadow duration-300" 
              width="40" 
              height="40"
              loading="eager"
              decoding="async"
            />
            <div className="flex flex-col">
              <span className="font-display font-bold text-lg leading-tight text-foreground">
                NCTC
              </span>
              <span className="text-[10px] text-muted-foreground leading-tight">
                National Computer Training Centre
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-8">
            <Link to="/" className="text-sm font-medium text-foreground hover:text-primary transition-colors">
              Home
            </Link>
            <Link to="/courses" className="text-sm font-medium text-muted-foreground hover:text-primary transition-colors">
              Courses
            </Link>
            <Link to="/about" className="text-sm font-medium text-muted-foreground hover:text-primary transition-colors">
              About Us
            </Link>
            <Link to="/contact" className="text-sm font-medium text-muted-foreground hover:text-primary transition-colors">
              Contact
            </Link>
            
            {/* Verify Link */}
            <Link to="/verify" className="flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-primary transition-colors">
              <Shield className="w-4 h-4" />
              Verify
            </Link>
            <Link to="/ticket-status" className="flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-primary transition-colors">
              <Ticket className="w-4 h-4" />
              Support
            </Link>
            <Link to="/results" className="flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-primary transition-colors">
              <GraduationCap className="w-4 h-4" />
              Results
            </Link>
          </div>

          {/* Auth Buttons + AI Chat */}
          <div className="hidden md:flex items-center gap-3">
            {onOpenChat && (
              <Button
                variant="ghost"
                size="icon"
                onClick={onOpenChat}
                className="relative"
                title="Ask AI Assistant"
              >
                <MessageCircle className="w-5 h-5 text-primary" />
                <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-success animate-pulse" />
              </Button>
            )}
            <Button variant="ghost" asChild>
              <Link to="/login">Login</Link>
            </Button>
            <Button variant="hero" asChild>
              <Link to="/register">Join Now</Link>
            </Button>
          </div>

          {/* Mobile Menu Button */}
          <div className="md:hidden flex items-center gap-2">
            {onOpenChat && (
              <Button
                variant="ghost"
                size="icon"
                onClick={onOpenChat}
                className="relative"
              >
                <MessageCircle className="w-5 h-5 text-primary" />
                <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-success animate-pulse" />
              </Button>
            )}
            <button
              className="p-2 rounded-lg hover:bg-accent transition-colors"
              onClick={() => setIsOpen(!isOpen)}
              aria-label={isOpen ? "Close menu" : "Open menu"}
              aria-expanded={isOpen}
            >
              {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isOpen && (
          <div className="md:hidden py-4 border-t border-border/50 animate-slide-up">
            <div className="flex flex-col gap-3">
              <Link to="/" className="px-4 py-2 text-sm font-medium text-foreground hover:bg-accent rounded-lg transition-colors">
                Home
              </Link>
              <Link to="/courses" className="px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent rounded-lg transition-colors">
                Courses
              </Link>
              <Link to="/about" className="px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent rounded-lg transition-colors">
                About Us
              </Link>
              <Link to="/contact" className="px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent rounded-lg transition-colors">
                Contact
              </Link>
              <Link to="/verify" className="px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent rounded-lg transition-colors flex items-center gap-2">
                <Shield className="w-4 h-4" /> Verify Documents
              </Link>
              <Link to="/ticket-status" className="px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent rounded-lg transition-colors flex items-center gap-2">
                <Ticket className="w-4 h-4" /> Support Ticket
              </Link>
              <Link to="/results" className="px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent rounded-lg transition-colors flex items-center gap-2">
                <GraduationCap className="w-4 h-4" /> Results
              </Link>
              
              <div className="flex flex-col gap-2 pt-3 border-t border-border/50">
                <Button variant="outline" asChild className="w-full">
                  <Link to="/login">Login</Link>
                </Button>
                <Button variant="hero" asChild className="w-full">
                  <Link to="/register">Join Now</Link>
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
