import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Mail, Send, Eye, Clock, CheckCircle2, XCircle, Users, Loader2, X } from "lucide-react";

const AdminSendEmail = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [recipientType, setRecipientType] = useState("students");
  const [customEmails, setCustomEmails] = useState<string[]>([]);
  const [emailInput, setEmailInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [logs, setLogs] = useState<any[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);

  useEffect(() => {
    fetchLogs();
  }, []);

  const fetchLogs = async () => {
    const { data } = await supabase
      .from("admin_email_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    if (data) setLogs(data);
    setLogsLoading(false);
  };

  const addCustomEmail = () => {
    const email = emailInput.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast({ title: "Invalid email address", variant: "destructive" });
      return;
    }
    if (customEmails.includes(email)) {
      toast({ title: "Email already added", variant: "destructive" });
      return;
    }
    setCustomEmails(prev => [...prev, email]);
    setEmailInput("");
  };

  const removeCustomEmail = (email: string) => {
    setCustomEmails(prev => prev.filter(e => e !== email));
  };

  const handleSend = async () => {
    if (!subject.trim()) { toast({ title: "Subject is required", variant: "destructive" }); return; }
    if (!message.trim()) { toast({ title: "Message is required", variant: "destructive" }); return; }
    if (recipientType === "custom" && customEmails.length === 0) {
      toast({ title: "Add at least one recipient email", variant: "destructive" }); return;
    }

    setIsSending(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-admin-email", {
        body: { subject, message, recipientType, customEmails },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast({
        title: "Emails sent!",
        description: `Sent: ${data.sentCount} | Failed: ${data.failedCount}`,
      });
      setSubject("");
      setMessage("");
      setCustomEmails([]);
      fetchLogs();
    } catch (error: any) {
      toast({ title: "Failed to send emails", description: error.message, variant: "destructive" });
    } finally {
      setIsSending(false);
    }
  };

  const previewHTML = `
    <div style="font-family:'Segoe UI',sans-serif;max-width:600px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
      <div style="background:linear-gradient(135deg,#1e3a5f,#2d5a87);padding:30px 20px;text-align:center;">
        <h1 style="color:#fff;margin:0;font-size:24px;">NCTC</h1>
        <p style="color:#c9a227;margin:5px 0 0;font-size:13px;">National Computer Training Centre</p>
      </div>
      <div style="padding:30px 24px;">
        <h2 style="color:#1e3a5f;margin:0 0 20px;font-size:20px;">${subject || "Subject Preview"}</h2>
        <div style="color:#333;font-size:15px;line-height:1.7;">${message || "<em>Your message will appear here...</em>"}</div>
      </div>
      <div style="background:#1e3a5f;padding:20px;text-align:center;">
        <p style="color:#c9a227;margin:0 0 5px;font-size:14px;font-weight:bold;">National Computer Training Centre</p>
        <p style="color:#94a3b8;margin:0;font-size:12px;">📧 nctcon6@gmail.com | 🌐 nctc.in.net</p>
      </div>
    </div>`;

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Admin"}>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-bold flex items-center gap-2">
            <Mail className="w-6 h-6" /> Send Email
          </h1>
          <p className="text-sm text-muted-foreground">Compose and send branded emails to users</p>
        </div>

        <Tabs defaultValue="compose" className="w-full">
          <TabsList>
            <TabsTrigger value="compose">Compose</TabsTrigger>
            <TabsTrigger value="history">Sent History</TabsTrigger>
          </TabsList>

          <TabsContent value="compose">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Send className="w-5 h-5" /> Compose Email</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* Audience */}
                <div className="space-y-2">
                  <Label>Select Audience</Label>
                  <Select value={recipientType} onValueChange={setRecipientType}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="students">All Students</SelectItem>
                      <SelectItem value="teachers">All Teachers</SelectItem>
                      <SelectItem value="all">All Users</SelectItem>
                      <SelectItem value="custom">Custom Emails</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Custom emails input */}
                {recipientType === "custom" && (
                  <div className="space-y-2">
                    <Label>Recipients</Label>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Enter email address"
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addCustomEmail())}
                      />
                      <Button type="button" variant="outline" onClick={addCustomEmail}>Add</Button>
                    </div>
                    {customEmails.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {customEmails.map((email) => (
                          <Badge key={email} variant="secondary" className="gap-1 pr-1">
                            {email}
                            <button onClick={() => removeCustomEmail(email)} className="ml-1 hover:text-destructive">
                              <X className="w-3 h-3" />
                            </button>
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Subject */}
                <div className="space-y-2">
                  <Label>Subject *</Label>
                  <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Email subject line" maxLength={200} />
                </div>

                {/* Message */}
                <div className="space-y-2">
                  <Label>Message *</Label>
                  <Textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Write your email message here... (supports HTML)"
                    className="min-h-[200px]"
                  />
                  <p className="text-xs text-muted-foreground">You can use basic HTML tags like &lt;b&gt;, &lt;i&gt;, &lt;br&gt;, &lt;ul&gt;, &lt;li&gt; for formatting.</p>
                </div>

                {/* Actions */}
                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <Button variant="outline" onClick={() => setShowPreview(true)} disabled={!subject && !message}>
                    <Eye className="w-4 h-4 mr-2" /> Preview
                  </Button>
                  <Button onClick={handleSend} disabled={isSending}>
                    {isSending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                    {isSending ? "Sending..." : "Send Email"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="history">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Clock className="w-5 h-5" /> Email History</CardTitle>
              </CardHeader>
              <CardContent>
                {logsLoading ? (
                  <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
                ) : logs.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No emails sent yet.</p>
                ) : (
                  <div className="overflow-x-auto -mx-4 sm:mx-0">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Subject</TableHead>
                          <TableHead>Audience</TableHead>
                          <TableHead>Sent</TableHead>
                          <TableHead>Failed</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Date</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {logs.map((log) => (
                          <TableRow key={log.id}>
                            <TableCell className="font-medium max-w-[200px] truncate">{log.subject}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="capitalize">{log.recipient_type}</Badge>
                            </TableCell>
                            <TableCell className="text-green-600">{log.sent_count}</TableCell>
                            <TableCell className="text-destructive">{log.failed_count}</TableCell>
                            <TableCell>
                              <Badge className={
                                log.status === "sent" ? "bg-green-500/10 text-green-600 border-green-500/20" :
                                log.status === "failed" ? "bg-red-500/10 text-red-600 border-red-500/20" :
                                "bg-yellow-500/10 text-yellow-600 border-yellow-500/20"
                              }>
                                {log.status === "sent" && <CheckCircle2 className="w-3 h-3 mr-1" />}
                                {log.status === "failed" && <XCircle className="w-3 h-3 mr-1" />}
                                {log.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                              {new Date(log.created_at).toLocaleDateString("en-IN", { dateStyle: "medium" })}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Preview Dialog */}
        <Dialog open={showPreview} onOpenChange={setShowPreview}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Email Preview</DialogTitle>
            </DialogHeader>
            <div dangerouslySetInnerHTML={{ __html: previewHTML }} />
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
};

export default AdminSendEmail;
