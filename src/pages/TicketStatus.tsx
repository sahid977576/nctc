import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Search, Ticket, Clock, CheckCircle2, AlertCircle, Send, ArrowLeft, Phone, Mail, User } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import SEOHead from "@/components/SEOHead";
import Navbar from "@/components/landing/Navbar";
import Footer from "@/components/landing/Footer";

const statusColors: Record<string, string> = {
  open: "bg-blue-100 text-blue-700",
  in_progress: "bg-yellow-100 text-yellow-700",
  resolved: "bg-green-100 text-green-700",
  closed: "bg-muted text-muted-foreground",
};

const statusIcons: Record<string, any> = {
  open: AlertCircle,
  in_progress: Clock,
  resolved: CheckCircle2,
  closed: CheckCircle2,
};

const TicketStatus = () => {
  const [ticketNumber, setTicketNumber] = useState("");
  const [ticket, setTicket] = useState<any>(null);
  const [searching, setSearching] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const { toast } = useToast();

  // Raise ticket form
  const [raiseForm, setRaiseForm] = useState({ name: "", email: "", phone: "", subject: "", description: "" });
  const [raising, setRaising] = useState(false);
  const [raisedTicket, setRaisedTicket] = useState<string | null>(null);

  const handleSearch = async () => {
    if (!ticketNumber.trim()) return;
    setSearching(true);
    setNotFound(false);
    setTicket(null);
    const { data } = await supabase
      .from("support_tickets")
      .select("*")
      .eq("ticket_number", ticketNumber.trim().toUpperCase())
      .maybeSingle();
    if (data) {
      setTicket(data);
    } else {
      setNotFound(true);
    }
    setSearching(false);
  };

  const handleRaise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!raiseForm.name || !raiseForm.email || !raiseForm.subject || !raiseForm.description) {
      toast({ title: "Missing Fields", description: "Please fill all required fields.", variant: "destructive" });
      return;
    }
    setRaising(true);
    try {
      const res = await supabase.functions.invoke("create-support-ticket", {
        body: {
          userName: raiseForm.name,
          userEmail: raiseForm.email,
          userPhone: raiseForm.phone,
          subject: raiseForm.subject,
          description: raiseForm.description,
          conversationHistory: [],
        },
      });
      if (res.data?.ticketNumber) {
        setRaisedTicket(res.data.ticketNumber);
        setRaiseForm({ name: "", email: "", phone: "", subject: "", description: "" });
        toast({ title: "Ticket Raised! 🎫", description: `Your ticket number is ${res.data.ticketNumber}` });
      } else {
        throw new Error(res.data?.error || "Failed to raise ticket");
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setRaising(false);
    }
  };

  const StatusIcon = ticket ? statusIcons[ticket.status] || AlertCircle : AlertCircle;

  return (
    <>
      <SEOHead title="NCTC : Check Ticket Status" description="Check the status of your support ticket or raise a new ticket at NCTC." canonicalPath="/ticket-status" />
      <Navbar />
      <div className="min-h-screen pt-24 pb-16 bg-gradient-to-br from-background via-background to-primary/5">
        <div className="container mx-auto px-4 max-w-2xl">
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary mb-4">
              <Ticket className="w-4 h-4" /> Support Tickets
            </div>
            <h1 className="text-3xl font-display font-bold text-foreground">Support Ticket Center</h1>
            <p className="text-muted-foreground mt-2">Check your ticket status or raise a new support request</p>
          </div>

          <Tabs defaultValue="check" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="check"><Search className="w-4 h-4 mr-2" /> Check Status</TabsTrigger>
              <TabsTrigger value="raise"><Send className="w-4 h-4 mr-2" /> Raise Ticket</TabsTrigger>
            </TabsList>

            <TabsContent value="check" className="mt-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Check Ticket Status</CardTitle>
                  <CardDescription>Enter your ticket number to see the current status</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex gap-2">
                    <Input
                      placeholder="e.g. NCTC-TKT-2026-00001"
                      value={ticketNumber}
                      onChange={(e) => setTicketNumber(e.target.value.toUpperCase())}
                      onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                      className="h-12"
                    />
                    <Button onClick={handleSearch} disabled={searching} className="h-12 px-6">
                      {searching ? <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" /> : <Search className="w-4 h-4" />}
                    </Button>
                  </div>

                  {notFound && (
                    <div className="p-4 rounded-lg bg-destructive/10 text-destructive text-center">
                      <AlertCircle className="w-6 h-6 mx-auto mb-2" />
                      <p className="font-medium">Ticket not found</p>
                      <p className="text-sm">Please check the ticket number and try again.</p>
                    </div>
                  )}

                  {ticket && (
                    <div className="space-y-4 animate-in slide-in-from-bottom-4">
                      <div className="p-4 rounded-lg border bg-card">
                        <div className="flex items-center justify-between mb-3">
                          <span className="font-mono font-bold text-lg">{ticket.ticket_number}</span>
                          <Badge className={statusColors[ticket.status] || ""}>{ticket.status.replace("_", " ").toUpperCase()}</Badge>
                        </div>
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between"><span className="text-muted-foreground">Subject:</span><span className="font-medium">{ticket.subject}</span></div>
                          <div className="flex justify-between"><span className="text-muted-foreground">Priority:</span><Badge variant="outline">{ticket.priority}</Badge></div>
                          <div className="flex justify-between"><span className="text-muted-foreground">Created:</span><span>{new Date(ticket.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span></div>
                        </div>
                      </div>

                      <div className="p-4 rounded-lg border bg-card">
                        <h4 className="font-medium mb-2">Description</h4>
                        <p className="text-sm text-muted-foreground whitespace-pre-wrap">{ticket.description}</p>
                      </div>

                      {ticket.admin_response && (
                        <div className="p-4 rounded-lg border bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800">
                          <h4 className="font-medium text-green-700 dark:text-green-400 mb-2">Admin Response</h4>
                          <p className="text-sm whitespace-pre-wrap">{ticket.admin_response}</p>
                          {ticket.responded_at && <p className="text-xs text-muted-foreground mt-2">Responded: {new Date(ticket.responded_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</p>}
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="raise" className="mt-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Raise a Support Ticket</CardTitle>
                  <CardDescription>Describe your issue and we'll get back to you soon</CardDescription>
                </CardHeader>
                <CardContent>
                  {raisedTicket ? (
                    <div className="text-center py-8 space-y-4">
                      <div className="w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center mx-auto">
                        <CheckCircle2 className="w-8 h-8 text-green-600" />
                      </div>
                      <h3 className="text-xl font-bold">Ticket Raised Successfully!</h3>
                      <div className="p-4 rounded-lg bg-primary/10 inline-block">
                        <p className="text-sm text-muted-foreground">Your Ticket Number</p>
                        <p className="text-2xl font-mono font-bold text-primary">{raisedTicket}</p>
                      </div>
                      <p className="text-sm text-muted-foreground">A confirmation email has been sent. Save your ticket number for future reference.</p>
                      <Button variant="outline" onClick={() => { setRaisedTicket(null); setTicketNumber(raisedTicket); }}>
                        Check Status
                      </Button>
                    </div>
                  ) : (
                    <form onSubmit={handleRaise} className="space-y-4">
                      <div className="grid sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Name *</Label>
                          <div className="relative">
                            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                            <Input placeholder="Your name" value={raiseForm.name} onChange={(e) => setRaiseForm((p) => ({ ...p, name: e.target.value }))} className="pl-10" required />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label>Email *</Label>
                          <div className="relative">
                            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                            <Input type="email" placeholder="your@email.com" value={raiseForm.email} onChange={(e) => setRaiseForm((p) => ({ ...p, email: e.target.value }))} className="pl-10" required />
                          </div>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label>Phone <span className="text-muted-foreground text-xs">(Optional)</span></Label>
                        <div className="relative">
                          <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input type="tel" placeholder="+91 98765 43210" value={raiseForm.phone} onChange={(e) => setRaiseForm((p) => ({ ...p, phone: e.target.value }))} className="pl-10" />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label>Subject *</Label>
                        <Input placeholder="Brief description of your issue" value={raiseForm.subject} onChange={(e) => setRaiseForm((p) => ({ ...p, subject: e.target.value }))} required />
                      </div>
                      <div className="space-y-2">
                        <Label>Description *</Label>
                        <Textarea placeholder="Please describe your issue in detail..." value={raiseForm.description} onChange={(e) => setRaiseForm((p) => ({ ...p, description: e.target.value }))} rows={5} required />
                      </div>
                      <Button type="submit" className="w-full" disabled={raising}>
                        {raising ? <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-2" /> : <Send className="w-4 h-4 mr-2" />}
                        Submit Ticket
                      </Button>
                    </form>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <div className="text-center mt-8">
            <Link to="/" className="text-sm text-muted-foreground hover:text-primary transition-colors flex items-center justify-center gap-1">
              <ArrowLeft className="w-4 h-4" /> Back to Home
            </Link>
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
};

export default TicketStatus;
