import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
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
import { Mail, Send, Eye, Clock, CheckCircle2, XCircle, Loader2, X, Paperclip, FileIcon, Sparkles, Wand2 } from "lucide-react";
import { Switch } from "@/components/ui/switch";

interface Attachment {
  name: string;
  content: string; // base64
  contentType: string;
  size: number;
}

interface EmailComposerProps {
  senderRole: "admin" | "co_admin" | "teacher";
}

const EmailComposer = ({ senderRole }: EmailComposerProps) => {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [recipientType, setRecipientType] = useState("students");
  const [customEmails, setCustomEmails] = useState<string[]>([]);
  const [emailInput, setEmailInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [logs, setLogs] = useState<any[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiHtmlMode, setAiHtmlMode] = useState(false);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [aiTone, setAiTone] = useState("professional");
  const [aiLength, setAiLength] = useState("medium");
  useEffect(() => { fetchLogs(); }, []);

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

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    
    const maxSize = 10 * 1024 * 1024; // 10MB per file
    const maxTotal = 20 * 1024 * 1024; // 20MB total
    
    const currentTotal = attachments.reduce((sum, a) => sum + a.size, 0);
    
    for (const file of Array.from(files)) {
      if (file.size > maxSize) {
        toast({ title: `${file.name} exceeds 10MB limit`, variant: "destructive" });
        continue;
      }
      if (currentTotal + file.size > maxTotal) {
        toast({ title: "Total attachment size exceeds 20MB", variant: "destructive" });
        break;
      }
      
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = (reader.result as string).split(",")[1];
        setAttachments(prev => [...prev, {
          name: file.name,
          content: base64,
          contentType: file.type || "application/octet-stream",
          size: file.size,
        }]);
      };
      reader.readAsDataURL(file);
    }
    
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const handleAiGenerate = async () => {
    if (!aiPrompt.trim()) {
      toast({ title: "Please describe what you want the email to say", variant: "destructive" });
      return;
    }
    setAiGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-email-writer", {
        body: { prompt: aiPrompt.trim(), format: aiHtmlMode ? "html" : "text", tone: aiTone, length: aiLength },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      if (data?.content) {
        setMessage(data.content);
        toast({ title: "✨ Email content generated!", description: "Review and edit as needed before sending." });
      }
    } catch (err: any) {
      toast({ title: "AI generation failed", description: err.message, variant: "destructive" });
    } finally {
      setAiGenerating(false);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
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
        body: {
          subject, message, recipientType, customEmails,
          attachments: attachments.map(a => ({ name: a.name, content: a.content, contentType: a.contentType })),
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast({ title: "Emails sent!", description: `Sent: ${data.sentCount} | Failed: ${data.failedCount}` });
      setSubject("");
      setMessage("");
      setCustomEmails([]);
      setAttachments([]);
      fetchLogs();
    } catch (error: any) {
      toast({ title: "Failed to send emails", description: error.message, variant: "destructive" });
    } finally {
      setIsSending(false);
    }
  };

  const previewHTML = `
    <div style="font-family:'Segoe UI',sans-serif;max-width:600px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(30,58,95,0.12);border-left:5px solid #1e3a5f;border-right:5px solid #2d5a87;">
      <div style="background:linear-gradient(135deg,#1e3a5f 0%,#2d5a87 50%,#3b7dd8 100%);padding:28px 24px;text-align:center;">
        <h1 style="color:#fff;margin:0;font-size:26px;letter-spacing:2px;font-weight:800;">NCTC</h1>
        <p style="color:#c9a227;margin:6px 0 0;font-size:13px;font-weight:600;">National Computer Training Centre</p>
      </div>
      <div style="background:linear-gradient(135deg,#2563eb,#1d4ed8);padding:16px 24px;text-align:center;">
        <h2 style="color:#fff;margin:0;font-size:18px;font-weight:700;">${subject || "Subject Preview"}</h2>
      </div>
      <div style="padding:28px 28px 32px;">
        <div style="color:#374151;font-size:15px;line-height:1.8;">${message || "<em>Your message will appear here...</em>"}</div>
      </div>
      <div style="background:linear-gradient(135deg,#1e3a5f,#162d4a);padding:24px 20px;text-align:center;">
        <p style="color:#c9a227;margin:0 0 6px;font-size:15px;font-weight:700;">National Computer Training Centre</p>
        <p style="color:#94a3b8;margin:0 0 4px;font-size:12px;">📧 nctcon6@gmail.com | 🌐 nctc.in.net</p>
        <p style="color:#94a3b8;margin:0 0 8px;font-size:12px;">📍 Malda, West Bengal, India</p>
        <div style="border-top:1px solid rgba(201,162,39,0.3);margin:12px 40px 0;padding-top:10px;">
          <p style="color:#64748b;margin:0;font-size:11px;">© ${new Date().getFullYear()} NCTC. All rights reserved.</p>
        </div>
      </div>
    </div>`;

  const audienceOptions = senderRole === "teacher"
    ? [{ value: "students", label: "My Students" }, { value: "custom", label: "Custom Emails" }]
    : [
        { value: "students", label: "All Students" },
        { value: "teachers", label: "All Teachers" },
        { value: "all", label: "All Users" },
        { value: "custom", label: "Custom Emails" },
      ];

  return (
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
              <div className="space-y-2">
                <Label>Select Audience</Label>
                <Select value={recipientType} onValueChange={setRecipientType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {audienceOptions.map(opt => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {recipientType === "custom" && (
                <div className="space-y-2">
                  <Label>Recipients</Label>
                  <div className="flex gap-2">
                    <Input placeholder="Enter email address" value={emailInput} onChange={(e) => setEmailInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addCustomEmail())} />
                    <Button type="button" variant="outline" onClick={addCustomEmail}>Add</Button>
                  </div>
                  {customEmails.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {customEmails.map((email) => (
                        <Badge key={email} variant="secondary" className="gap-1 pr-1">
                          {email}
                          <button onClick={() => setCustomEmails(prev => prev.filter(e => e !== email))} className="ml-1 hover:text-destructive"><X className="w-3 h-3" /></button>
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <Label>Subject *</Label>
                <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Email subject line" maxLength={200} />
              </div>

              <div className="space-y-2">
                <Label>Message *</Label>
                <Textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Write your email message here... (supports HTML)" className="min-h-[200px]" />
                <p className="text-xs text-muted-foreground">Use basic HTML tags for formatting.</p>
              </div>

              {/* AI Email Writer */}
              <div className="space-y-3 p-4 rounded-xl border border-primary/20 bg-primary/5">
                <button
                  type="button"
                  onClick={() => setShowAiPanel(p => !p)}
                  className="flex items-center gap-2 text-sm font-semibold text-primary hover:underline w-full"
                >
                  <Sparkles className="w-4 h-4" />
                  ✨ AI Email Writer
                  <span className="text-xs text-muted-foreground ml-auto">{showAiPanel ? "Hide" : "Expand"}</span>
                </button>
                {showAiPanel && (
                  <div className="space-y-3 pt-2">
                    <Textarea
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      placeholder="Describe what you want... e.g. 'Write a welcome email for new students joining DCA course with fee details and schedule'"
                      className="min-h-[80px]"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Tone</Label>
                        <Select value={aiTone} onValueChange={setAiTone}>
                          <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="professional">Professional</SelectItem>
                            <SelectItem value="formal">Formal</SelectItem>
                            <SelectItem value="friendly">Friendly</SelectItem>
                            <SelectItem value="casual">Casual</SelectItem>
                            <SelectItem value="urgent">Urgent</SelectItem>
                            <SelectItem value="motivational">Motivational</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Length</Label>
                        <Select value={aiLength} onValueChange={setAiLength}>
                          <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="short">Short (2-3 lines)</SelectItem>
                            <SelectItem value="medium">Medium (1 paragraph)</SelectItem>
                            <SelectItem value="long">Long (detailed)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Format</Label>
                        <div className="flex items-center gap-2 h-9 pt-1">
                          <Switch checked={aiHtmlMode} onCheckedChange={setAiHtmlMode} id="ai-html-mode" />
                          <Label htmlFor="ai-html-mode" className="text-xs cursor-pointer">HTML design</Label>
                        </div>
                      </div>
                    </div>
                    {/* Live preview summary */}
                    {aiPrompt.trim() && (
                      <div className="rounded-lg border border-border bg-muted/50 p-3 space-y-1.5">
                        <p className="text-xs font-medium text-foreground flex items-center gap-1.5">
                          <Eye className="w-3.5 h-3.5 text-primary" /> Generation Preview
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <Badge variant="secondary" className="text-xs capitalize">{aiTone}</Badge>
                          <Badge variant="outline" className="text-xs">
                            {aiLength === "short" ? "~50-120 chars · 2-3 lines" : aiLength === "medium" ? "~200-500 chars · 5-8 lines" : "~600-1500 chars · 12-25 lines"}
                          </Badge>
                          <Badge variant="outline" className="text-xs">{aiHtmlMode ? "HTML styled" : "Plain text"}</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          <span className="font-medium">Prompt:</span> {aiPrompt.trim()}
                        </p>
                      </div>
                    )}
                    <div className="flex items-center justify-end">
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={handleAiGenerate}
                        disabled={aiGenerating || !aiPrompt.trim()}
                        className="gap-2"
                      >
                        {aiGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                        {aiGenerating ? "Generating..." : "Generate Email"}
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label>Attachments <span className="text-muted-foreground text-xs">(Optional, max 20MB total)</span></Label>
                <input type="file" ref={fileInputRef} className="hidden" multiple onChange={handleFileSelect} accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.jpg,.jpeg,.png,.txt,.zip" />
                <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()}>
                  <Paperclip className="w-4 h-4 mr-2" /> Attach Files
                </Button>
                {attachments.length > 0 && (
                  <div className="space-y-2 mt-2">
                    {attachments.map((att, idx) => (
                      <div key={idx} className="flex items-center gap-2 p-2 rounded-lg border bg-muted/30">
                        <FileIcon className="w-4 h-4 text-muted-foreground shrink-0" />
                        <span className="text-sm truncate flex-1">{att.name}</span>
                        <span className="text-xs text-muted-foreground">{formatFileSize(att.size)}</span>
                        <button onClick={() => removeAttachment(idx)} className="text-muted-foreground hover:text-destructive"><X className="w-4 h-4" /></button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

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
                          <TableCell><Badge variant="outline" className="capitalize">{log.recipient_type}</Badge></TableCell>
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

      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Email Preview</DialogTitle></DialogHeader>
          <div dangerouslySetInnerHTML={{ __html: previewHTML }} />
          {attachments.length > 0 && (
            <div className="mt-4 p-3 rounded-lg border bg-muted/30">
              <p className="text-sm font-medium mb-2">📎 Attachments ({attachments.length})</p>
              {attachments.map((att, idx) => (
                <p key={idx} className="text-xs text-muted-foreground">{att.name} ({formatFileSize(att.size)})</p>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default EmailComposer;
