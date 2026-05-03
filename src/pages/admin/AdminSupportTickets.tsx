import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { 
  Ticket, Search, Mail, Phone, User, Clock, MessageSquare, 
  Send, Filter, RefreshCcw, Eye, Trash2, CheckCircle2, 
  AlertCircle, AlertTriangle, ChevronDown, BarChart3, Loader2
} from "lucide-react";
import { format } from "date-fns";
import SEOHead from "@/components/SEOHead";

interface SupportTicket {
  id: string;
  ticket_number: string;
  user_name: string;
  user_email: string;
  user_phone: string | null;
  subject: string;
  description: string;
  conversation_history: any[];
  status: string;
  priority: string;
  admin_notes: string | null;
  admin_response: string | null;
  responded_by: string | null;
  responded_at: string | null;
  created_at: string;
  updated_at: string;
}

const statusColors: Record<string, string> = {
  open: "bg-blue-100 text-blue-700 border-blue-200",
  in_progress: "bg-yellow-100 text-yellow-700 border-yellow-200",
  resolved: "bg-green-100 text-green-700 border-green-200",
  closed: "bg-gray-100 text-gray-700 border-gray-200",
};

const priorityColors: Record<string, string> = {
  low: "bg-gray-100 text-gray-600",
  medium: "bg-blue-100 text-blue-600",
  high: "bg-orange-100 text-orange-600",
  urgent: "bg-red-100 text-red-600",
};

const priorityIcons: Record<string, any> = {
  low: ChevronDown,
  medium: AlertCircle,
  high: AlertTriangle,
  urgent: AlertTriangle,
};

const AdminSupportTickets = () => {
  const { user, profile, role } = useAuth();
  const { toast } = useToast();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [responseText, setResponseText] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [newStatus, setNewStatus] = useState("");
  const [newPriority, setNewPriority] = useState("");
  const [sending, setSending] = useState(false);
  const [viewConversation, setViewConversation] = useState(false);

  const fetchTickets = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("support_tickets")
      .select("*")
      .order("created_at", { ascending: false });

    if (data) setTickets(data as unknown as SupportTicket[]);
    if (error) console.error("Error fetching tickets:", error);
    setLoading(false);
  };

  useEffect(() => {
    fetchTickets();
  }, []);

  const filteredTickets = tickets.filter(t => {
    const matchesSearch = search === "" || 
      t.ticket_number.toLowerCase().includes(search.toLowerCase()) ||
      t.user_name.toLowerCase().includes(search.toLowerCase()) ||
      t.user_email.toLowerCase().includes(search.toLowerCase()) ||
      t.subject.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "all" || t.status === statusFilter;
    const matchesPriority = priorityFilter === "all" || t.priority === priorityFilter;
    return matchesSearch && matchesStatus && matchesPriority;
  });

  const openTicket = (ticket: SupportTicket) => {
    setSelectedTicket(ticket);
    setResponseText(ticket.admin_response || "");
    setAdminNotes(ticket.admin_notes || "");
    setNewStatus(ticket.status);
    setNewPriority(ticket.priority);
  };

  const handleUpdateTicket = async () => {
    if (!selectedTicket) return;
    setSending(true);

    try {
      // Update ticket
      const updates: any = {
        status: newStatus,
        priority: newPriority,
        admin_notes: adminNotes,
        admin_response: responseText,
      };

      if (responseText && responseText !== selectedTicket.admin_response) {
        updates.responded_by = profile?.id;
        updates.responded_at = new Date().toISOString();
      }

      const { error } = await supabase
        .from("support_tickets")
        .update(updates)
        .eq("id", selectedTicket.id);

      if (error) throw error;

      // Send email if there's a new response
      if (responseText && responseText !== selectedTicket.admin_response) {
        await supabase.functions.invoke("send-ticket-response", {
          body: {
            ticketId: selectedTicket.id,
            response: responseText,
            adminName: profile?.full_name || "NCTC Support",
          },
        });
      }

      toast({ title: "Ticket Updated", description: "Ticket has been updated and response sent to user." });
      setSelectedTicket(null);
      fetchTickets();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  const handleDeleteTicket = async (id: string) => {
    if (!confirm("Are you sure you want to delete this ticket?")) return;
    const { error } = await supabase.from("support_tickets").delete().eq("id", id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Deleted", description: "Ticket has been deleted." });
      fetchTickets();
    }
  };

  // Stats
  const stats = {
    total: tickets.length,
    open: tickets.filter(t => t.status === "open").length,
    inProgress: tickets.filter(t => t.status === "in_progress").length,
    resolved: tickets.filter(t => t.status === "resolved").length,
    highPriority: tickets.filter(t => t.priority === "high" || t.priority === "urgent").length,
  };

  if (!user || (role !== "admin" && role !== "co_admin")) return null;

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || ""} userSubtitle="Administrator">
      <SEOHead title="Support Tickets - Admin" description="Manage support tickets" />
      
      <div className="space-y-6 p-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Ticket className="h-6 w-6 text-primary" />
              Support Tickets
            </h1>
            <p className="text-muted-foreground text-sm">Manage and respond to user support tickets</p>
          </div>
          <Button onClick={fetchTickets} variant="outline" size="sm" className="gap-2">
            <RefreshCcw className="h-4 w-4" /> Refresh
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            { label: "Total", value: stats.total, icon: BarChart3, color: "text-primary" },
            { label: "Open", value: stats.open, icon: AlertCircle, color: "text-blue-500" },
            { label: "In Progress", value: stats.inProgress, icon: Clock, color: "text-yellow-500" },
            { label: "Resolved", value: stats.resolved, icon: CheckCircle2, color: "text-green-500" },
            { label: "High Priority", value: stats.highPriority, icon: AlertTriangle, color: "text-red-500" },
          ].map((stat, i) => (
            <Card key={i} className="overflow-hidden">
              <CardContent className="p-4 flex items-center gap-3">
                <div className={`p-2 rounded-lg bg-muted ${stat.color}`}>
                  <stat.icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stat.value}</p>
                  <p className="text-xs text-muted-foreground">{stat.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by ticket number, name, email, or subject..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="open">Open</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="resolved">Resolved</SelectItem>
                  <SelectItem value="closed">Closed</SelectItem>
                </SelectContent>
              </Select>
              <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Priority" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Priority</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Tickets List */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : filteredTickets.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Ticket className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="font-semibold text-lg">No Tickets Found</h3>
              <p className="text-muted-foreground text-sm">No support tickets match your filters.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {filteredTickets.map((ticket) => {
              const PriorityIcon = priorityIcons[ticket.priority] || AlertCircle;
              return (
                <Card key={ticket.id} className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => openTicket(ticket)}>
                  <CardContent className="p-4">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <code className="text-xs font-mono bg-muted px-2 py-0.5 rounded">{ticket.ticket_number}</code>
                          <Badge variant="outline" className={statusColors[ticket.status]}>
                            {ticket.status.replace("_", " ")}
                          </Badge>
                          <Badge variant="outline" className={priorityColors[ticket.priority]}>
                            <PriorityIcon className="h-3 w-3 mr-1" />
                            {ticket.priority}
                          </Badge>
                        </div>
                        <h3 className="font-semibold text-sm truncate">{ticket.subject}</h3>
                        <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground flex-wrap">
                          <span className="flex items-center gap-1"><User className="h-3 w-3" />{ticket.user_name}</span>
                          <span className="flex items-center gap-1"><Mail className="h-3 w-3" />{ticket.user_email}</span>
                          <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{format(new Date(ticket.created_at), "dd MMM yyyy, hh:mm a")}</span>
                        </div>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <Button variant="outline" size="sm" className="gap-1" onClick={(e) => { e.stopPropagation(); openTicket(ticket); }}>
                          <Eye className="h-3.5 w-3.5" /> View
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={(e) => { e.stopPropagation(); handleDeleteTicket(ticket.id); }}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Ticket Detail Dialog */}
      <Dialog open={!!selectedTicket} onOpenChange={(open) => !open && setSelectedTicket(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {selectedTicket && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Ticket className="h-5 w-5 text-primary" />
                  {selectedTicket.ticket_number}
                </DialogTitle>
              </DialogHeader>

              <div className="space-y-4">
                {/* Ticket Info */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-muted-foreground">Name</label>
                    <p className="font-medium text-sm">{selectedTicket.user_name}</p>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Email</label>
                    <p className="font-medium text-sm">{selectedTicket.user_email}</p>
                  </div>
                  {selectedTicket.user_phone && (
                    <div>
                      <label className="text-xs text-muted-foreground">Phone</label>
                      <p className="font-medium text-sm">{selectedTicket.user_phone}</p>
                    </div>
                  )}
                  <div>
                    <label className="text-xs text-muted-foreground">Created</label>
                    <p className="font-medium text-sm">{format(new Date(selectedTicket.created_at), "dd MMM yyyy, hh:mm a")}</p>
                  </div>
                </div>

                {/* Subject & Description */}
                <div>
                  <label className="text-xs text-muted-foreground">Subject</label>
                  <p className="font-semibold">{selectedTicket.subject}</p>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Problem Description (AI Summary)</label>
                  <div className="bg-muted rounded-lg p-3 text-sm whitespace-pre-wrap mt-1">
                    {selectedTicket.description}
                  </div>
                </div>

                {/* Chat History */}
                {selectedTicket.conversation_history && selectedTicket.conversation_history.length > 0 && (
                  <div>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="gap-2 mb-2"
                      onClick={() => setViewConversation(!viewConversation)}
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      {viewConversation ? "Hide" : "View"} Chat History ({selectedTicket.conversation_history.length} messages)
                    </Button>
                    {viewConversation && (
                      <ScrollArea className="h-48 border rounded-lg p-3">
                        <div className="space-y-2">
                          {(selectedTicket.conversation_history as any[]).map((msg: any, i: number) => (
                            <div key={i} className={`flex gap-2 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                              <div className={`max-w-[80%] rounded-lg px-3 py-1.5 text-xs ${
                                msg.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted"
                              }`}>
                                {msg.content}
                              </div>
                            </div>
                          ))}
                        </div>
                      </ScrollArea>
                    )}
                  </div>
                )}

                {/* Status & Priority */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">Status</label>
                    <Select value={newStatus} onValueChange={setNewStatus}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="open">Open</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="resolved">Resolved</SelectItem>
                        <SelectItem value="closed">Closed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">Priority</label>
                    <Select value={newPriority} onValueChange={setNewPriority}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                        <SelectItem value="urgent">Urgent</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Admin Notes */}
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Internal Notes (not visible to user)</label>
                  <Textarea
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    placeholder="Add internal notes..."
                    rows={2}
                  />
                </div>

                {/* Response to User */}
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block flex items-center gap-1">
                    <Send className="h-3 w-3" /> Response to User (will be emailed)
                  </label>
                  <Textarea
                    value={responseText}
                    onChange={(e) => setResponseText(e.target.value)}
                    placeholder="Write your response to the user..."
                    rows={4}
                  />
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setSelectedTicket(null)}>Cancel</Button>
                <Button onClick={handleUpdateTicket} disabled={sending} className="gap-2">
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  Update & Send Response
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default AdminSupportTickets;
