import { useState } from "react";
import { CalendarDays, Sparkles, MessageSquare, Layout, Mail, Youtube, Megaphone, Loader2, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { useUsageLimits } from "@/hooks/useUsageLimits";

type ContentPlan = {
  summary: string;
  hooks: string[];
  carousels: { title: string; slides: number; platform: string }[];
  emails: { subject: string; purpose: string }[];
  youtube: { title: string; format: string }[];
  calendar: { day: number; platform: string; type: string; title: string; caption: string }[];
  leadMagnet: { title: string; format: string; description: string };
};

export default function ContentPlanner() {
  const [niche, setNiche] = useState("");
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<ContentPlan | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const { checkLimit, trackUsage, getRemaining, isUnlimited, plan: userPlan } = useUsageLimits();

  const days = userPlan === "free" ? 7 : 30;

  const handleGenerate = async () => {
    if (!niche.trim()) { toast({ title: "Enter a niche", variant: "destructive" }); return; }
    if (!checkLimit("content_planner")) return;

    setLoading(true);
    setPlan(null);
    try {
      const { data, error } = await supabase.functions.invoke("content-planner", {
        body: { niche, days },
      });
      if (error) throw error;
      if (data?.error) { toast({ title: "Error", description: data.error, variant: "destructive" }); return; }
      setPlan(data);
      await trackUsage("content_planner");
      toast({ title: "Content plan generated!", description: `${days}-day strategy ready.` });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const copyHook = (hook: string, i: number) => {
    navigator.clipboard.writeText(hook);
    setCopiedIndex(i);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const platformColors: Record<string, string> = {
    Instagram: "bg-pink-500/10 text-pink-600 border-pink-500/20",
    TikTok: "bg-black/10 text-black dark:text-white border-black/20",
    YouTube: "bg-red-500/10 text-red-600 border-red-500/20",
    Twitter: "bg-blue-500/10 text-blue-600 border-blue-500/20",
    LinkedIn: "bg-blue-700/10 text-blue-700 border-blue-700/20",
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center gap-3 mb-2">
          <div className="gradient-primary rounded-lg p-2">
            <CalendarDays className="h-5 w-5 text-primary-foreground" />
          </div>
          <h1 className="font-display text-2xl font-bold">AI Content Planner</h1>
        </div>
        <p className="text-muted-foreground">Generate a full {days}-day content strategy powered by AI.</p>
        {!isUnlimited && (
          <p className="text-xs text-muted-foreground mt-1">{getRemaining("content_planner")} plans remaining this month</p>
        )}
      </motion.div>

      <div className="flex gap-3">
        <Input
          placeholder="Enter niche or topic (e.g. fitness coaching, SaaS marketing)..."
          value={niche}
          onChange={(e) => setNiche(e.target.value)}
          className="text-base"
          onKeyDown={(e) => e.key === "Enter" && handleGenerate()}
        />
        <Button onClick={handleGenerate} disabled={loading || !niche.trim()} className="gradient-primary text-primary-foreground hover:opacity-90">
          {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Sparkles className="h-4 w-4 mr-2" />}
          {loading ? "Generating..." : "Generate Plan"}
        </Button>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">AI is building your {days}-day content strategy...</p>
          </div>
        </div>
      )}

      {plan && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {[
              { title: "Short-Form Hooks", icon: MessageSquare, count: plan.hooks?.length || 0, color: "text-primary" },
              { title: "Carousel Ideas", icon: Layout, count: plan.carousels?.length || 0, color: "text-accent" },
              { title: "Email Sequences", icon: Mail, count: plan.emails?.length || 0, color: "text-primary" },
              { title: "YouTube Ideas", icon: Youtube, count: plan.youtube?.length || 0, color: "text-accent" },
              { title: "Lead Magnet", icon: Megaphone, count: 1, color: "text-primary" },
            ].map((s) => (
              <div key={s.title} className="rounded-xl border border-border bg-card p-4 text-center shadow-soft">
                <s.icon className={`h-5 w-5 mx-auto mb-2 ${s.color}`} />
                <div className="text-2xl font-display font-bold">{s.count}</div>
                <div className="text-xs text-muted-foreground">{s.title}</div>
              </div>
            ))}
          </div>

          {plan.summary && (
            <div className="rounded-xl border border-border bg-card p-4 shadow-soft">
              <p className="text-sm text-muted-foreground">{plan.summary}</p>
            </div>
          )}

          <Tabs defaultValue="hooks" className="space-y-4">
            <TabsList className="bg-muted">
              <TabsTrigger value="hooks">Hooks</TabsTrigger>
              <TabsTrigger value="calendar">Calendar</TabsTrigger>
              <TabsTrigger value="carousels">Carousels</TabsTrigger>
              <TabsTrigger value="emails">Emails</TabsTrigger>
              <TabsTrigger value="youtube">YouTube</TabsTrigger>
            </TabsList>

            <TabsContent value="hooks">
              <div className="rounded-xl border border-border bg-card p-6 shadow-soft space-y-3">
                <h3 className="font-display font-semibold mb-4">Viral Short-Form Hooks</h3>
                {plan.hooks?.map((hook, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-muted group">
                    <span className="gradient-primary text-primary-foreground text-xs font-bold w-6 h-6 rounded flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    <p className="text-sm flex-1">{hook}</p>
                    <button onClick={() => copyHook(hook, i)} className="opacity-0 group-hover:opacity-100 transition-opacity">
                      {copiedIndex === i ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5 text-muted-foreground" />}
                    </button>
                  </div>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="calendar">
              <div className="rounded-xl border border-border bg-card p-6 shadow-soft space-y-3">
                <h3 className="font-display font-semibold mb-4">{days}-Day Content Calendar</h3>
                <div className="space-y-2">
                  {plan.calendar?.map((item, i) => (
                    <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-muted">
                      <span className="gradient-primary text-primary-foreground text-xs font-bold w-8 h-6 rounded flex items-center justify-center shrink-0">
                        D{item.day}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge variant="outline" className={platformColors[item.platform] || ""}>{item.platform}</Badge>
                          <span className="text-xs text-muted-foreground">{item.type}</span>
                        </div>
                        <p className="text-sm font-medium">{item.title}</p>
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{item.caption}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </TabsContent>

            <TabsContent value="carousels">
              <div className="rounded-xl border border-border bg-card p-6 shadow-soft space-y-3">
                <h3 className="font-display font-semibold mb-4">Carousel Ideas</h3>
                {plan.carousels?.map((c, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-muted">
                    <Layout className="h-4 w-4 text-accent shrink-0" />
                    <div className="flex-1">
                      <p className="text-sm font-medium">{c.title}</p>
                      <p className="text-xs text-muted-foreground">{c.slides} slides · {c.platform}</p>
                    </div>
                  </div>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="emails">
              <div className="rounded-xl border border-border bg-card p-6 shadow-soft space-y-3">
                <h3 className="font-display font-semibold mb-4">Email Sequence</h3>
                {plan.emails?.map((e, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-muted">
                    <Mail className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium">{e.subject}</p>
                      <p className="text-xs text-muted-foreground">{e.purpose}</p>
                    </div>
                  </div>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="youtube">
              <div className="rounded-xl border border-border bg-card p-6 shadow-soft space-y-3">
                <h3 className="font-display font-semibold mb-4">YouTube Ideas</h3>
                {plan.youtube?.map((y, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-muted">
                    <Youtube className="h-4 w-4 text-red-500 shrink-0" />
                    <div className="flex-1">
                      <p className="text-sm font-medium">{y.title}</p>
                      <p className="text-xs text-muted-foreground">{y.format}</p>
                    </div>
                  </div>
                ))}
              </div>
            </TabsContent>
          </Tabs>

          {plan.leadMagnet && (
            <div className="rounded-xl border border-border bg-card p-6 shadow-soft">
              <h3 className="font-display font-semibold mb-3">🧲 Lead Magnet Strategy</h3>
              <p className="text-sm font-medium">{plan.leadMagnet.title}</p>
              <p className="text-xs text-muted-foreground mt-1">Format: {plan.leadMagnet.format}</p>
              <p className="text-sm text-muted-foreground mt-2">{plan.leadMagnet.description}</p>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}
