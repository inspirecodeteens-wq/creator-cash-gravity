import { useEffect, useState, useRef } from "react";
import { MessageSquare, Send, Loader2, ArrowRight, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";

type ChatMessage = {
  id: string;
  user_id: string;
  sender_role: string;
  message: string;
  created_at: string;
};

export default function UpgradeChat() {
  const { session } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [displayName, setDisplayName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [nameSet, setNameSet] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!session?.user?.id) return;
    // Pre-fill from profile
    const name = session.user.user_metadata?.full_name || session.user.user_metadata?.name || "";
    const email = session.user.email || "";
    setDisplayName(name);
    setContactEmail(email);
    if (name && email) setNameSet(true);

    supabase
      .from("chat_messages")
      .select("*")
      .eq("user_id", session.user.id)
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        if (data && data.length > 0) {
          setMessages(data);
          setNameSet(true); // Already chatted before
        }
        setLoading(false);
      });

    const channel = supabase
      .channel("user-chat")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages", filter: `user_id=eq.${session.user.id}` },
        (payload) => {
          setMessages((prev) => {
            if (prev.some((m) => m.id === payload.new.id)) return prev;
            return [...prev, payload.new as ChatMessage];
          });
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [session?.user?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleStartChat = () => {
    if (!displayName.trim() || !contactEmail.trim()) {
      toast({ title: "Please enter your name and email", variant: "destructive" });
      return;
    }
    setNameSet(true);
  };

  const sendMessage = async () => {
    if (!newMessage.trim() || !session?.user?.id) return;
    setSending(true);
    
    // If first message, prepend name/email
    let msgToSend = newMessage.trim();
    if (messages.length === 0) {
      msgToSend = `[${displayName} · ${contactEmail}]\n${msgToSend}`;
    }

    const { error } = await supabase.from("chat_messages").insert({
      user_id: session.user.id,
      sender_role: "user",
      message: msgToSend,
    });
    if (error) {
      toast({ title: "Failed to send", variant: "destructive" });
    } else {
      setNewMessage("");
    }
    setSending(false);
  };

  const sendQuickMessage = (text: string) => {
    setNewMessage(text);
    setTimeout(() => {
      const btn = document.getElementById("send-btn");
      if (btn) btn.click();
    }, 100);
  };

  if (!nameSet) {
    return (
      <div className="max-w-md mx-auto mt-12">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
          <div className="text-center space-y-2">
            <div className="mx-auto w-14 h-14 rounded-2xl gradient-primary flex items-center justify-center">
              <MessageSquare className="h-7 w-7 text-primary-foreground" />
            </div>
            <h1 className="font-display text-2xl font-bold">Request an Upgrade</h1>
            <p className="text-muted-foreground text-sm">
              Enter your details to start a chat with the admin for plan upgrades.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-6 shadow-soft space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Your Name</label>
              <Input placeholder="John Doe" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Your Email</label>
              <Input type="email" placeholder="john@example.com" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
            </div>
            <Button onClick={handleStartChat} disabled={!displayName.trim() || !contactEmail.trim()} className="w-full gradient-primary text-primary-foreground hover:opacity-90">
              <User className="h-4 w-4 mr-2" /> Start Chat
            </Button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto w-14 h-14 rounded-2xl gradient-primary flex items-center justify-center">
            <MessageSquare className="h-7 w-7 text-primary-foreground" />
          </div>
          <h1 className="font-display text-2xl font-bold">Upgrade Request</h1>
          <p className="text-muted-foreground text-sm">
            Chat with the admin to request a plan upgrade. {displayName && `Chatting as ${displayName}`}
          </p>
        </div>

        {messages.length === 0 && !loading && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground text-center">Quick messages:</p>
            <div className="flex flex-wrap gap-2 justify-center">
              {[
                "I'd like to upgrade to Pro plan",
                "I'd like to upgrade to Business plan",
                "Can I get a trial for Pro?",
              ].map((msg) => (
                <Button key={msg} variant="outline" size="sm" onClick={() => sendQuickMessage(msg)}>
                  {msg} <ArrowRight className="h-3 w-3 ml-1" />
                </Button>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-xl border border-border bg-card shadow-soft overflow-hidden">
          <div className="h-[400px] overflow-y-auto p-4 space-y-3">
            {loading ? (
              <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
            ) : messages.length === 0 ? (
              <p className="text-center text-sm text-muted-foreground py-12">No messages yet. Send a message to start.</p>
            ) : (
              messages.map((msg) => (
                <div key={msg.id} className={`flex ${msg.sender_role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                    msg.sender_role === "user" ? "gradient-primary text-primary-foreground rounded-br-md" : "bg-muted text-foreground rounded-bl-md"
                  }`}>
                    {msg.message}
                    <div className={`text-[10px] mt-1 ${msg.sender_role === "user" ? "text-primary-foreground/60" : "text-muted-foreground"}`}>
                      {new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </div>
                  </div>
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </div>

          <div className="border-t border-border p-3">
            <form onSubmit={(e) => { e.preventDefault(); sendMessage(); }} className="flex gap-2">
              <Input placeholder="Type your message..." value={newMessage} onChange={(e) => setNewMessage(e.target.value)} disabled={sending} className="flex-1" />
              <Button id="send-btn" type="submit" disabled={sending || !newMessage.trim()} className="gradient-primary text-primary-foreground">
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </form>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
