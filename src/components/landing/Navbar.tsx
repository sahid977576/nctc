import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Menu, X, Shield, ChevronDown, Award, FileText, User } from "lucide-react";
import nctcLogo from "@/assets/nctc-logo.png";

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 glass border-b border-border/50">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 group">
            <img src={nctcLogo} alt="NCTC Logo" className="w-10 h-10 rounded-xl object-cover shadow-md group-hover:shadow-glow transition-shadow duration-300" />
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
            
            {/* Verify Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-primary transition-colors outline-none">
                <Shield className="w-4 h-4" />
                Verify
                <ChevronDown className="w-3 h-3" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 bg-background border border-border shadow-lg z-50">
                <DropdownMenuItem asChild>
                  <Link to="/verify-certificate" className="flex items-center gap-2 cursor-pointer">
                    <Award className="w-4 h-4 text-primary" />
                    Verify Certificate
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/verify-marksheet" className="flex items-center gap-2 cursor-pointer">
                    <FileText className="w-4 h-4 text-primary" />
                    Verify Marksheet
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/verify-student" className="flex items-center gap-2 cursor-pointer">
                    <User className="w-4 h-4 text-primary" />
                    Verify Student ID
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Auth Buttons */}
          <div className="hidden md:flex items-center gap-3">
            <Button variant="ghost" asChild>
              <Link to="/login">Login</Link>
            </Button>
            <Button variant="hero" asChild>
              <Link to="/register">Join Now</Link>
            </Button>
          </div>

          {/* Mobile Menu Button */}
          <button
            className="md:hidden p-2 rounded-lg hover:bg-accent transition-colors"
            onClick={() => setIsOpen(!isOpen)}
          >
            {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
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
              
              {/* Verify Section - Mobile */}
              <div className="px-4 py-2">
                <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1">
                  <Shield className="w-3 h-3" /> Verification
                </p>
                <div className="flex flex-col gap-1 ml-4">
                  <Link to="/verify-certificate" className="py-1.5 text-sm text-muted-foreground hover:text-primary transition-colors flex items-center gap-2">
                    <Award className="w-4 h-4" /> Verify Certificate
                  </Link>
                  <Link to="/verify-marksheet" className="py-1.5 text-sm text-muted-foreground hover:text-primary transition-colors flex items-center gap-2">
                    <FileText className="w-4 h-4" /> Verify Marksheet
                  </Link>
                  <Link to="/verify-student" className="py-1.5 text-sm text-muted-foreground hover:text-primary transition-colors flex items-center gap-2">
                    <User className="w-4 h-4" /> Verify Student ID
                  </Link>
                </div>
              </div>
              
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