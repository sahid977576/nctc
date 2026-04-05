import { useState, useRef, useEffect, useImperativeHandle, forwardRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { 
  MessageCircle, 
  X, 
  Send, 
  Bot, 
  User, 
  Loader2,
  Sparkles,
  GraduationCap,
  Ticket,
  CheckCircle2,
  AlertCircle,
  Copy,
  Mail
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

interface Message {
  role: "user" | "assistant";
  content: string;
}

export interface PublicAIAssistantRef {
  openChat: () => void;
}

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-public-inquiry`;

const suggestedQuestions = [
  "What courses do you offer?",
  "How can I enroll?",
  "What are the fees?",
  "I need help with an issue",
];

type TicketStage = "none" | "collecting_info" | "confirm" | "submitting" | "done";

interface TicketData {
  name: string;
  email: string;
  phone: string;
  subject: string;
  description: string;
}

export const PublicAIAssistant = forwardRef<PublicAIAssistantRef>((_, ref) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [ticketStage, setTicketStage] = useState<TicketStage>("none");
  const [ticketData, setTicketData] = useState<TicketData>({ name: "", email: "", phone: "", subject: "", description: "" });
  const [ticketStep, setTicketStep] = useState(0);
  const [createdTicketNumber, setCreatedTicketNumber] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  useImperativeHandle(ref, () => ({
    openChat: () => setIsOpen(true),
  }));

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, ticketStage]);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  const addAssistantMessage = (content: string) => {
    setMessages(prev => [...prev, { role: "assistant", content }]);
  };

  const startTicketFlow = () => {
    setTicketStage("collecting_info");
    setTicketStep(0);
    setTicketData({ name: "", email: "", phone: "", subject: "", description: "" });
    addAssistantMessage("I'll help you raise a support ticket. Our team will get back to you as soon as possible.\n\n📝 **Let's get your details:**\n\nWhat is your **full name**?");
  };

  const handleTicketInput = (text: string) => {
    setMessages(prev => [...prev, { role: "user", content: text }]);
    setInput("");

    const steps = [
      { field: "name", next: "What is your **email address**? (We'll send the ticket confirmation here)" },
      { field: "email", next: "What is your **phone number**? (Optional - type 'skip' to skip)" },
      { field: "phone", next: "Please provide a **short subject** for your issue:" },
      { field: "subject", next: null },
    ];

    if (ticketStep < steps.length) {
      const step = steps[ticketStep];
      const value = step.field === "phone" && text.toLowerCase() === "skip" ? "" : text;
      
      // Validate email
      if (step.field === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
        addAssistantMessage("⚠️ That doesn't look like a valid email address. Please enter a valid email:");
        return;
      }

      setTicketData(prev => ({ ...prev, [step.field as keyof TicketData]: value }));
      
      if (step.next) {
        addAssistantMessage(step.next);
        setTicketStep(prev => prev + 1);
      } else {
        // Subject collected, now generate AI description from conversation
        setTicketData(prev => ({ ...prev, subject: text }));
        generateTicketDescription(text);
      }
    }
  };

  const generateTicketDescription = (subject: string) => {
    // Build description from conversation history
    const chatHistory = messages
      .filter(m => m.role === "user")
      .map(m => m.content)
      .filter(c => !["skip"].includes(c.toLowerCase()))
      .join("\n");

    const description = `User Issue Summary:\n${subject}\n\nConversation Context:\n${chatHistory}`;
    
    setTicketData(prev => ({ ...prev, description }));
    setTicketStage("confirm");
    
    addAssistantMessage(
      `📋 **Ticket Summary:**\n\n` +
      `👤 **Name:** ${ticketData.name}\n` +
      `📧 **Email:** ${ticketData.email}\n` +
      `${ticketData.phone ? `📱 **Phone:** ${ticketData.phone}\n` : ""}` +
      `📌 **Subject:** ${subject}\n\n` +
      `Would you like to **submit** this ticket? (Type **yes** to confirm or **no** to cancel)`
    );
  };

  const submitTicket = async () => {
    setTicketStage("submitting");
    addAssistantMessage("⏳ Creating your support ticket...");

    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-support-ticket`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            userName: ticketData.name,
            userEmail: ticketData.email,
            userPhone: ticketData.phone || null,
            subject: ticketData.subject,
            description: ticketData.description,
            conversationHistory: messages.map(m => ({ role: m.role, content: m.content })),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "Failed to create ticket");

      setCreatedTicketNumber(data.ticketNumber);
      setTicketStage("done");

      addAssistantMessage(
        `✅ **Support Ticket Created Successfully!**\n\n` +
        `🎫 **Ticket Number:** \`${data.ticketNumber}\`\n\n` +
        `📧 A confirmation email has been sent to **${ticketData.email}**.\n\n` +
        `Our support team will review your issue and respond as soon as possible. Please save your ticket number for reference.\n\n` +
        `Is there anything else I can help you with?`
      );

      toast({
        title: "Ticket Created!",
        description: `Ticket ${data.ticketNumber} has been created successfully.`,
      });
    } catch (error: any) {
      console.error("Ticket creation error:", error);
      setTicketStage("none");
      addAssistantMessage(
        `❌ Sorry, there was an error creating your ticket. Please try again or contact NCTC directly.\n\nError: ${error.message}`
      );
    }
  };

  const handleSend = async (messageText?: string) => {
    const text = messageText || input.trim();
    if (!text || isLoading) return;

    // Handle ticket flow
    if (ticketStage === "collecting_info") {
      handleTicketInput(text);
      return;
    }

    if (ticketStage === "confirm") {
      setMessages(prev => [...prev, { role: "user", content: text }]);
      setInput("");
      if (text.toLowerCase().startsWith("yes") || text.toLowerCase() === "y") {
        submitTicket();
      } else {
        setTicketStage("none");
        addAssistantMessage("❌ Ticket cancelled. Feel free to ask me anything else!");
      }
      return;
    }

    // Check if user wants to raise a ticket
    const ticketKeywords = ["ticket", "support ticket", "raise ticket", "complaint", "issue", "problem", "not resolved", "need help", "speak to someone", "talk to someone", "human", "agent"];
    const lowerText = text.toLowerCase();
    const wantsTicket = ticketKeywords.some(k => lowerText.includes(k));

    const userMessage: Message = { role: "user", content: text };
    setMessages(prev => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    let assistantContent = "";

    try {
      const response = await fetch(CHAT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({ messages: [...messages, userMessage] }),
      });

      if (!response.ok || !response.body) {
        throw new Error("Failed to get response");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      setMessages(prev => [...prev, { role: "assistant", content: "" }]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        let newlineIndex: number;
        while ((newlineIndex = buffer.indexOf("\n")) !== -1) {
          let line = buffer.slice(0, newlineIndex);
          buffer = buffer.slice(newlineIndex + 1);

          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (line.startsWith(":") || line.trim() === "") continue;
          if (!line.startsWith("data: ")) continue;

          const jsonStr = line.slice(6).trim();
          if (jsonStr === "[DONE]") break;

          try {
            const parsed = JSON.parse(jsonStr);
            const content = parsed.choices?.[0]?.delta?.content;
            if (content) {
              assistantContent += content;
              setMessages(prev => {
                const updated = [...prev];
                if (updated[updated.length - 1]?.role === "assistant") {
                  updated[updated.length - 1] = { role: "assistant", content: assistantContent };
                }
                return updated;
              });
            }
          } catch {
            buffer = line + "\n" + buffer;
            break;
          }
        }
      }

      // After AI response, if user wanted ticket, offer to create one
      if (wantsTicket && ticketStage === "none") {
        setTimeout(() => {
          addAssistantMessage(
            "🎫 It seems like you need further assistance. I can **raise a support ticket** for you so our team can look into this personally.\n\n" +
            "Would you like me to create a support ticket? Click the button below or type **'raise ticket'**."
          );
        }, 500);
      }
    } catch (error) {
      console.error("Chat error:", error);
      setMessages(prev => [
        ...prev.filter(m => m.content !== ""),
        { 
          role: "assistant", 
          content: "I apologize, but I'm having trouble connecting right now. Would you like me to raise a support ticket instead? Type **'raise ticket'** to proceed." 
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const copyTicketNumber = () => {
    navigator.clipboard.writeText(createdTicketNumber);
    toast({ title: "Copied!", description: "Ticket number copied to clipboard." });
  };

  // Check if user typed "raise ticket" type messages
  const handleInputChange = (value: string) => {
    setInput(value);
  };

  const handleRaiseTicket = () => {
    if (ticketStage === "none" || ticketStage === "done") {
      setTicketStage("none");
      setCreatedTicketNumber("");
      startTicketFlow();
    }
  };

  return (
    <>
      {/* Floating Button */}
      <Button
        onClick={() => setIsOpen(true)}
        className={cn(
          "fixed bottom-6 right-6 z-50 h-14 w-14 rounded-full shadow-lg",
          "bg-gradient-to-r from-primary to-accent hover:shadow-xl",
          "transition-all duration-300 hover:scale-110",
          isOpen && "hidden"
        )}
        size="icon"
      >
        <MessageCircle className="h-6 w-6 text-primary-foreground" />
        <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-success animate-pulse" />
      </Button>

      {/* Chat Window */}
      {isOpen && (
        <Card className="fixed bottom-6 right-6 z-50 w-[400px] max-w-[calc(100vw-3rem)] h-[580px] max-h-[calc(100vh-3rem)] shadow-2xl flex flex-col border-border/50 overflow-hidden animate-in slide-in-from-bottom-5 duration-300">
          {/* Header */}
          <CardHeader className="bg-gradient-to-r from-primary to-accent text-primary-foreground p-4 shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">NCTC Assistant</CardTitle>
                  <p className="text-xs text-primary-foreground/80 flex items-center gap-1">
                    <Sparkles className="h-3 w-3" />
                    AI Powered • Support Tickets
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-primary-foreground hover:bg-white/20"
                onClick={() => setIsOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>

          {/* Messages */}
          <CardContent className="flex-1 p-0 overflow-hidden flex flex-col">
            <ScrollArea className="flex-1 p-4" ref={scrollRef}>
              {messages.length === 0 ? (
                <div className="space-y-4">
                  <div className="text-center py-6">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4 animate-in zoom-in duration-500">
                      <Bot className="h-8 w-8 text-primary" />
                    </div>
                    <h3 className="font-semibold text-lg mb-2">Welcome to NCTC!</h3>
                    <p className="text-sm text-muted-foreground">
                      I'm here to help you learn about our courses, admissions, and more. If I can't resolve your issue, I'll create a support ticket for you!
                    </p>
                  </div>
                  
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground text-center">Try asking:</p>
                    <div className="flex flex-wrap gap-2 justify-center">
                      {suggestedQuestions.map((q, i) => (
                        <Button
                          key={i}
                          variant="outline"
                          size="sm"
                          className="text-xs h-auto py-2 px-3 animate-in fade-in duration-300"
                          style={{ animationDelay: `${i * 100}ms` }}
                          onClick={() => {
                            if (q === "I need help with an issue") {
                              handleRaiseTicket();
                            } else {
                              handleSend(q);
                            }
                          }}
                        >
                          {q === "I need help with an issue" && <Ticket className="h-3 w-3 mr-1" />}
                          {q}
                        </Button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {messages.map((msg, i) => (
                    <div
                      key={i}
                      className={cn(
                        "flex gap-3 animate-in slide-in-from-bottom-2 duration-200",
                        msg.role === "user" ? "justify-end" : "justify-start"
                      )}
                    >
                      {msg.role === "assistant" && (
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                          <Bot className="h-4 w-4 text-primary" />
                        </div>
                      )}
                      <div
                        className={cn(
                          "max-w-[75%] rounded-2xl px-4 py-2.5 text-sm",
                          msg.role === "user"
                            ? "bg-primary text-primary-foreground rounded-br-md"
                            : "bg-muted rounded-bl-md"
                        )}
                      >
                        <p className="whitespace-pre-wrap">{msg.content || (isLoading && i === messages.length - 1 ? "..." : "")}</p>
                      </div>
                      {msg.role === "user" && (
                        <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center shrink-0">
                          <User className="h-4 w-4 text-muted-foreground" />
                        </div>
                      )}
                    </div>
                  ))}
                  {isLoading && messages[messages.length - 1]?.role !== "assistant" && (
                    <div className="flex gap-3 animate-in fade-in duration-200">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                        <Bot className="h-4 w-4 text-primary" />
                      </div>
                      <div className="bg-muted rounded-2xl rounded-bl-md px-4 py-2.5">
                        <div className="flex gap-1">
                          <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "0ms" }} />
                          <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "150ms" }} />
                          <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "300ms" }} />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Ticket created card */}
                  {ticketStage === "done" && createdTicketNumber && (
                    <div className="bg-success/10 border border-success/30 rounded-xl p-4 animate-in zoom-in duration-300">
                      <div className="flex items-center gap-2 mb-3">
                        <CheckCircle2 className="h-5 w-5 text-success" />
                        <span className="font-semibold text-sm text-success">Ticket Created</span>
                      </div>
                      <div className="flex items-center gap-2 bg-background rounded-lg p-3">
                        <Ticket className="h-4 w-4 text-primary" />
                        <code className="text-sm font-mono font-bold flex-1">{createdTicketNumber}</code>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={copyTicketNumber}>
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <div className="flex items-center gap-1 mt-2 text-xs text-muted-foreground">
                        <Mail className="h-3 w-3" />
                        Confirmation sent to {ticketData.email}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </ScrollArea>

            {/* Raise Ticket Button */}
            {ticketStage === "none" && messages.length > 2 && (
              <div className="px-4 pb-2 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full text-xs gap-2 border-dashed hover:border-primary hover:text-primary transition-colors"
                  onClick={handleRaiseTicket}
                >
                  <Ticket className="h-3.5 w-3.5" />
                  Raise a Support Ticket
                </Button>
              </div>
            )}

            {/* Input */}
            <div className="p-4 border-t bg-background shrink-0">
              <div className="flex gap-2">
                <Input
                  ref={inputRef}
                  value={input}
                  onChange={(e) => handleInputChange(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={
                    ticketStage === "collecting_info" 
                      ? "Type your answer..." 
                      : ticketStage === "confirm"
                      ? "Type yes or no..."
                      : "Ask about courses, fees, or raise a ticket..."
                  }
                  disabled={isLoading || ticketStage === "submitting"}
                  className="flex-1"
                />
                <Button
                  onClick={() => handleSend()}
                  disabled={!input.trim() || isLoading || ticketStage === "submitting"}
                  size="icon"
                  className="shrink-0"
                >
                  {isLoading || ticketStage === "submitting" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </>
  );
});

PublicAIAssistant.displayName = "PublicAIAssistant";
