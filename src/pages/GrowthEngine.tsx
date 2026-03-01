import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useUsageLimits } from "@/hooks/useUsageLimits";
import { toast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, CheckCircle2, Circle, ArrowRight, Rocket, Target, DollarSign, Megaphone, CalendarDays, FileText, Sparkles, ChevronDown, ChevronUp, Clock, AlertTriangle, TrendingUp, Shield, Zap, MessageSquare, Mail, Search, Award, Copy } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

type Stage = "input" | "market_validation" | "offer_engineering" | "revenue_math" | "traffic_strategy" | "execution_roadmap" | "content_plan" | "presell_page" | "complete";

const STAGES: { key: Stage; label: string; icon: any }[] = [
  { key: "market_validation", label: "Market Validation", icon: Target },
  { key: "offer_engineering", label: "Offer Engineer", icon: Sparkles },
  { key: "revenue_math", label: "Revenue Calculator", icon: DollarSign },
  { key: "traffic_strategy", label: "Traffic Strategy", icon: Megaphone },
  { key: "execution_roadmap", label: "30-Day Roadmap", icon: CalendarDays },
  { key: "content_plan", label: "Content Planner", icon: FileText },
  { key: "presell_page", label: "Pre-Sell Page", icon: Rocket },
];

export default function GrowthEngine() {
  const { session } = useAuth();
  const { checkLimit, trackUsage } = useUsageLimits();
  const [stage, setStage] = useState<Stage>("input");
  const [loading, setLoading] = useState(false);
  const [planId, setPlanId] = useState<string | null>(null);

  // Input fields
  const [niche, setNiche] = useState("");
  const [productType, setProductType] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [price, setPrice] = useState("");
  const [incomeGoal, setIncomeGoal] = useState("");
  const [closeRate, setCloseRate] = useState("5");

  // Stage outputs
  const [marketData, setMarketData] = useState<any>(null);
  const [offerData, setOfferData] = useState<any>(null);
  const [revenueData, setRevenueData] = useState<any>(null);
  const [trafficData, setTrafficData] = useState<any>(null);
  const [roadmapData, setRoadmapData] = useState<any>(null);
  const [contentData, setContentData] = useState<any>(null);
  const [presellData, setPresellData] = useState<any>(null);

  // Saved plans
  const [savedPlans, setSavedPlans] = useState<any[]>([]);
  const [viewingPlan, setViewingPlan] = useState<any>(null);

  useEffect(() => {
    if (session?.user?.id) loadSavedPlans();
  }, [session?.user?.id]);

  const loadSavedPlans = async () => {
    const { data } = await supabase
      .from("growth_plans")
      .select("*")
      .eq("user_id", session!.user.id)
      .order("created_at", { ascending: false })
      .limit(10);
    if (data) setSavedPlans(data);
  };

  const savePlan = async (updates: any) => {
    if (!session?.user?.id) return;
    if (planId) {
      await supabase.from("growth_plans").update(updates).eq("id", planId);
    } else {
      const { data } = await supabase.from("growth_plans").insert({
        user_id: session.user.id,
        project_name: niche,
        niche,
        product_type: productType,
        target_audience: targetAudience,
        price: price ? parseFloat(price) : null,
        income_goal: incomeGoal ? parseFloat(incomeGoal) : null,
        close_rate: closeRate ? parseFloat(closeRate) : null,
        ...updates,
      }).select("id").single();
      if (data) setPlanId(data.id);
    }
  };

  const runStage = async (stageName: Stage) => {
    if (!checkLimit("niche_analysis")) return;
    setLoading(true);
    setStage(stageName);

    try {
      switch (stageName) {
        case "market_validation": {
          const { data, error } = await supabase.functions.invoke("validate-market", {
            body: { niche, product_type: productType, target_audience: targetAudience, price },
          });
          if (error) throw error;
          if (data?.error) throw new Error(data.error);
          setMarketData(data);
          await trackUsage("niche_analysis");
          await savePlan({ market_validation: data, current_stage: "market_validation" });
          break;
        }
        case "offer_engineering": {
          const { data, error } = await supabase.functions.invoke("generate-offer", {
            body: { niche, product_type: productType, target_audience: targetAudience, price, market_validation: marketData },
          });
          if (error) throw error;
          if (data?.error) throw new Error(data.error);
          setOfferData(data);
          await savePlan({ offer_engineering: data, current_stage: "offer_engineering" });
          break;
        }
        case "revenue_math": {
          const priceNum = parseFloat(price) || 97;
          const goalNum = parseFloat(incomeGoal) || 10000;
          const rateNum = (parseFloat(closeRate) || 5) / 100;
          const requiredSales = Math.ceil(goalNum / priceNum);
          const requiredLeads = Math.ceil(requiredSales / rateNum);
          const dailyLeads = Math.ceil(requiredLeads / 30);
          const revData = {
            income_goal: goalNum,
            price: priceNum,
            close_rate: rateNum * 100,
            required_sales: requiredSales,
            required_leads: requiredLeads,
            daily_leads: dailyLeads,
            weekly_leads: dailyLeads * 7,
            funnel_suggestion: requiredLeads > 500 ? "High-volume funnel: Webinar or VSL" : requiredLeads > 100 ? "Mid-volume: Email sequence + retargeting" : "Low-volume: Direct outreach + DMs",
          };
          setRevenueData(revData);
          await savePlan({ revenue_math: revData, current_stage: "revenue_math" });
          break;
        }
        case "traffic_strategy": {
          const { data, error } = await supabase.functions.invoke("generate-traffic", {
            body: { niche, product_type: productType, target_audience: targetAudience, offer: offerData, revenue_math: revenueData },
          });
          if (error) throw error;
          if (data?.error) throw new Error(data.error);
          setTrafficData(data);
          await savePlan({ traffic_strategy: data, current_stage: "traffic_strategy" });
          break;
        }
        case "execution_roadmap": {
          const { data, error } = await supabase.functions.invoke("generate-roadmap", {
            body: { niche, product_type: productType, target_audience: targetAudience, offer: offerData, traffic_strategy: trafficData, revenue_math: revenueData },
          });
          if (error) throw error;
          if (data?.error) throw new Error(data.error);
          setRoadmapData(data);
          await savePlan({ execution_roadmap: data, current_stage: "execution_roadmap" });
          break;
        }
        case "content_plan": {
          const { data, error } = await supabase.functions.invoke("content-planner", {
            body: { niche, days: 30 },
          });
          if (error) throw error;
          if (data?.error) throw new Error(data.error);
          setContentData(data);
          await savePlan({ content_plan: data, current_stage: "content_plan" });
          break;
        }
        case "presell_page": {
          const { data, error } = await supabase.functions.invoke("generate-presell", {
            body: { niche, product_type: productType, target_audience: targetAudience, price, offer: offerData },
          });
          if (error) throw error;
          if (data?.error) throw new Error(data.error);
          setPresellData(data);
          await savePlan({ presell_page: data, current_stage: "complete" });
          setStage("complete");
          break;
        }
      }
      toast({ title: "Stage Complete ✓" });
    } catch (e: any) {
      toast({ title: "Error", description: e.message || "Something went wrong", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const runAll = async () => {
    for (const s of STAGES) {
      await runStage(s.key);
    }
  };

  const loadPlan = (plan: any) => {
    setViewingPlan(plan);
    setNiche(plan.niche || "");
    setProductType(plan.product_type || "");
    setTargetAudience(plan.target_audience || "");
    setPrice(plan.price?.toString() || "");
    setIncomeGoal(plan.income_goal?.toString() || "");
    setCloseRate(plan.close_rate?.toString() || "5");
    setPlanId(plan.id);
    setMarketData(plan.market_validation);
    setOfferData(plan.offer_engineering);
    setRevenueData(plan.revenue_math);
    setTrafficData(plan.traffic_strategy);
    setRoadmapData(plan.execution_roadmap);
    setContentData(plan.content_plan);
    setPresellData(plan.presell_page);
    setStage(plan.current_stage === "complete" ? "complete" : plan.current_stage || "market_validation");
  };

  const getStageIndex = (s: Stage) => STAGES.findIndex(st => st.key === s);
  const isStageComplete = (s: Stage) => {
    const map: Record<string, any> = {
      market_validation: marketData, offer_engineering: offerData, revenue_math: revenueData,
      traffic_strategy: trafficData, execution_roadmap: roadmapData, content_plan: contentData, presell_page: presellData,
    };
    return !!map[s];
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copied!" });
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center gap-3 mb-1">
          <div className="gradient-primary rounded-lg p-2"><Rocket className="h-5 w-5 text-primary-foreground" /></div>
          <h1 className="font-display text-2xl font-bold">Growth Engine</h1>
        </div>
        <p className="text-muted-foreground text-sm ml-12">Revenue architecture → Offer engineering → Traffic math → Execution roadmap</p>
      </motion.div>

      {/* Progress Bar */}
      {stage !== "input" && (
        <div className="flex items-center gap-1 overflow-x-auto pb-2">
          {STAGES.map((s, i) => (
            <button key={s.key} onClick={() => isStageComplete(s.key) && setStage(s.key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all whitespace-nowrap ${
                stage === s.key ? "gradient-primary text-primary-foreground" :
                isStageComplete(s.key) ? "bg-primary/10 text-primary cursor-pointer" :
                "bg-muted text-muted-foreground"
              }`}>
              {isStageComplete(s.key) ? <CheckCircle2 className="h-3 w-3" /> : <Circle className="h-3 w-3" />}
              {s.label}
            </button>
          ))}
        </div>
      )}

      {/* Input Stage */}
      {stage === "input" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
          {/* Saved Plans */}
          {savedPlans.length > 0 && (
            <Card className="p-4">
              <h3 className="font-display font-semibold mb-3">Previous Plans</h3>
              <div className="grid gap-2">
                {savedPlans.map(p => (
                  <button key={p.id} onClick={() => loadPlan(p)}
                    className="flex items-center justify-between p-3 rounded-lg border border-border hover:bg-muted/50 transition-colors text-left">
                    <div>
                      <p className="font-medium text-sm">{p.project_name || p.niche}</p>
                      <p className="text-xs text-muted-foreground">{new Date(p.created_at).toLocaleDateString()}</p>
                    </div>
                    <Badge variant="outline" className="text-xs capitalize">{p.current_stage?.replace("_", " ")}</Badge>
                  </button>
                ))}
              </div>
            </Card>
          )}

          <Card className="p-6 space-y-5">
            <div>
              <h2 className="font-display text-xl font-bold mb-1">Start Your Growth Plan</h2>
              <p className="text-sm text-muted-foreground">Fill in your business details. AI will build your complete revenue architecture.</p>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium mb-1.5 block">Niche / Industry *</label>
                <Input placeholder="e.g., Fitness coaching for busy dads" value={niche} onChange={e => setNiche(e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium mb-1.5 block">Product Type</label>
                <Input placeholder="e.g., Online course, SaaS, Coaching" value={productType} onChange={e => setProductType(e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium mb-1.5 block">Target Audience</label>
                <Input placeholder="e.g., Men 30-45 with office jobs" value={targetAudience} onChange={e => setTargetAudience(e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium mb-1.5 block">Product Price ($)</label>
                <Input type="number" placeholder="e.g., 97" value={price} onChange={e => setPrice(e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium mb-1.5 block">Monthly Income Goal ($)</label>
                <Input type="number" placeholder="e.g., 10000" value={incomeGoal} onChange={e => setIncomeGoal(e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium mb-1.5 block">Expected Close Rate (%)</label>
                <Input type="number" placeholder="e.g., 5" value={closeRate} onChange={e => setCloseRate(e.target.value)} />
              </div>
            </div>
            <div className="flex gap-3">
              <Button onClick={() => { if (!niche) { toast({ title: "Enter a niche", variant: "destructive" }); return; } runStage("market_validation"); }}
                className="gradient-primary text-primary-foreground" disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Rocket className="h-4 w-4 mr-2" />}
                Generate Growth Plan
              </Button>
            </div>
          </Card>
        </motion.div>
      )}

      {/* Loading State */}
      {loading && (
        <Card className="p-8 text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-3 text-primary" />
          <p className="font-medium">AI is analyzing...</p>
          <p className="text-sm text-muted-foreground">This may take 15-30 seconds</p>
        </Card>
      )}

      {/* Market Validation */}
      {marketData && (stage === "market_validation" || stage === "complete") && !loading && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="h-5 w-5 text-primary" />
                <h2 className="font-display text-lg font-bold">Market Validation</h2>
              </div>
              <Badge className={marketData.recommendation === "Proceed" ? "bg-green-500/10 text-green-600" : marketData.recommendation === "Reposition" ? "bg-yellow-500/10 text-yellow-600" : "bg-red-500/10 text-red-600"}>
                {marketData.recommendation}
              </Badge>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: "Demand", value: marketData.demand_score, sub: marketData.demand_level },
                { label: "Competition", value: marketData.competition_score, sub: marketData.competition_level },
                { label: "Buying Intent", value: marketData.buying_intent_score, sub: "" },
                { label: "Monetization", value: "", sub: marketData.monetization_difficulty },
              ].map(m => (
                <div key={m.label} className="rounded-lg border border-border p-3 text-center">
                  <p className="text-xs text-muted-foreground">{m.label}</p>
                  {m.value && <p className="text-2xl font-bold font-display">{m.value}</p>}
                  <p className="text-xs font-medium">{m.sub}</p>
                </div>
              ))}
            </div>

            <p className="text-sm bg-muted/50 p-3 rounded-lg">{marketData.recommendation_reason}</p>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <h4 className="text-sm font-semibold mb-2 flex items-center gap-1"><TrendingUp className="h-3.5 w-3.5" /> Opportunities</h4>
                <ul className="space-y-1">{marketData.opportunities?.map((o: string, i: number) => <li key={i} className="text-sm text-muted-foreground">• {o}</li>)}</ul>
              </div>
              <div>
                <h4 className="text-sm font-semibold mb-2 flex items-center gap-1"><AlertTriangle className="h-3.5 w-3.5" /> Risks</h4>
                <ul className="space-y-1">{marketData.risks?.map((r: string, i: number) => <li key={i} className="text-sm text-muted-foreground">• {r}</li>)}</ul>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-semibold mb-2">Top Paid Pain Points</h4>
              <div className="flex flex-wrap gap-2">
                {marketData.top_pain_points?.map((p: string, i: number) => <Badge key={i} variant="outline" className="text-xs">{p}</Badge>)}
              </div>
            </div>

            <div className="bg-muted/50 p-3 rounded-lg">
              <p className="text-xs text-muted-foreground">Best Target Segment</p>
              <p className="text-sm font-medium">{marketData.best_target_segment}</p>
            </div>

            {!offerData && stage !== "complete" && (
              <Button onClick={() => runStage("offer_engineering")} className="gradient-primary text-primary-foreground" disabled={loading}>
                Next: Engineer Your Offer <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            )}
          </Card>
        </motion.div>
      )}

      {/* Offer Engineering */}
      {offerData && (stage === "offer_engineering" || stage === "complete") && !loading && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              <h2 className="font-display text-lg font-bold">Offer Engineering</h2>
            </div>

            <div className="gradient-primary rounded-xl p-5 text-primary-foreground">
              <p className="text-xs opacity-80 mb-1">Your Offer</p>
              <h3 className="text-xl font-bold font-display mb-2">{offerData.offer_name}</h3>
              <p className="text-sm opacity-90">{offerData.one_liner}</p>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <div className="p-3 rounded-lg border border-border">
                  <p className="text-xs text-muted-foreground">Core Promise</p>
                  <p className="text-sm font-medium">{offerData.core_promise}</p>
                </div>
                <div className="p-3 rounded-lg border border-border">
                  <p className="text-xs text-muted-foreground">Transformation</p>
                  <p className="text-sm font-medium">{offerData.transformation}</p>
                </div>
                <div className="p-3 rounded-lg border border-border">
                  <p className="text-xs text-muted-foreground">Timeframe</p>
                  <p className="text-sm font-medium">{offerData.timeframe}</p>
                </div>
              </div>
              <div className="space-y-3">
                <div className="p-3 rounded-lg border border-border">
                  <p className="text-xs text-muted-foreground">Unique Mechanism</p>
                  <p className="text-sm font-medium">{offerData.unique_mechanism}</p>
                </div>
                <div className="p-3 rounded-lg border border-border">
                  <p className="text-xs text-muted-foreground">Guarantee</p>
                  <p className="text-sm font-medium flex items-center gap-1"><Shield className="h-3.5 w-3.5 text-primary" />{offerData.guarantee}</p>
                </div>
                <div className="p-3 rounded-lg border border-border">
                  <p className="text-xs text-muted-foreground">Price Anchor</p>
                  <p className="text-sm font-medium">{offerData.price_anchor}</p>
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-semibold mb-2">Bonuses</h4>
              <div className="grid gap-2">
                {offerData.bonuses?.map((b: any, i: number) => (
                  <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                    <Badge className="gradient-primary text-primary-foreground text-xs">#{i+1}</Badge>
                    <div>
                      <p className="text-sm font-medium">{b.name} <span className="text-muted-foreground">({b.value})</span></p>
                      <p className="text-xs text-muted-foreground">{b.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <Accordion type="single" collapsible>
              <AccordionItem value="objections">
                <AccordionTrigger className="text-sm font-semibold">Objection Handlers ({offerData.objection_handlers?.length})</AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-2">
                    {offerData.objection_handlers?.map((o: any, i: number) => (
                      <div key={i} className="p-3 rounded-lg bg-muted/50">
                        <p className="text-sm font-medium text-destructive">"  {o.objection}"</p>
                        <p className="text-sm text-muted-foreground mt-1">→ {o.response}</p>
                      </div>
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>

            {!revenueData && stage !== "complete" && (
              <Button onClick={() => runStage("revenue_math")} className="gradient-primary text-primary-foreground" disabled={loading}>
                Next: Calculate Revenue Math <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            )}
          </Card>
        </motion.div>
      )}

      {/* Revenue Calculator */}
      {revenueData && (stage === "revenue_math" || stage === "complete") && !loading && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="p-6 space-y-5">
            <div className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-primary" />
              <h2 className="font-display text-lg font-bold">Revenue Calculator</h2>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: "Monthly Goal", value: `$${revenueData.income_goal?.toLocaleString()}` },
                { label: "Required Sales", value: revenueData.required_sales },
                { label: "Required Leads", value: revenueData.required_leads },
                { label: "Daily Leads", value: revenueData.daily_leads },
              ].map(m => (
                <div key={m.label} className="rounded-xl border border-border p-4 text-center">
                  <p className="text-xs text-muted-foreground mb-1">{m.label}</p>
                  <p className="text-2xl font-bold font-display gradient-text">{m.value}</p>
                </div>
              ))}
            </div>

            <div className="bg-muted/50 rounded-lg p-4">
              <p className="text-xs text-muted-foreground mb-1">Funnel Suggestion</p>
              <p className="text-sm font-medium">{revenueData.funnel_suggestion}</p>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center text-sm">
              <div className="p-3 rounded-lg border border-border">
                <p className="text-xs text-muted-foreground">Price / Unit</p>
                <p className="font-bold">${revenueData.price}</p>
              </div>
              <div className="p-3 rounded-lg border border-border">
                <p className="text-xs text-muted-foreground">Close Rate</p>
                <p className="font-bold">{revenueData.close_rate}%</p>
              </div>
              <div className="p-3 rounded-lg border border-border">
                <p className="text-xs text-muted-foreground">Weekly Leads</p>
                <p className="font-bold">{revenueData.weekly_leads}</p>
              </div>
            </div>

            {!trafficData && stage !== "complete" && (
              <Button onClick={() => runStage("traffic_strategy")} className="gradient-primary text-primary-foreground" disabled={loading}>
                Next: Traffic Strategy <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            )}
          </Card>
        </motion.div>
      )}

      {/* Traffic Strategy */}
      {trafficData && (stage === "traffic_strategy" || stage === "complete") && !loading && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-primary" />
              <h2 className="font-display text-lg font-bold">Traffic Strategy</h2>
            </div>

            {trafficData.priority_actions && (
              <div className="gradient-primary rounded-xl p-4 text-primary-foreground">
                <p className="text-xs opacity-80 mb-2 font-medium">⚡ THIS WEEK'S PRIORITY ACTIONS</p>
                <ul className="space-y-1.5">
                  {trafficData.priority_actions.map((a: string, i: number) => (
                    <li key={i} className="text-sm flex items-start gap-2"><span className="font-bold">{i+1}.</span> {a}</li>
                  ))}
                </ul>
              </div>
            )}

            <Tabs defaultValue="search" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="search"><Search className="h-3.5 w-3.5 mr-1" />Search</TabsTrigger>
                <TabsTrigger value="authority"><Award className="h-3.5 w-3.5 mr-1" />Authority</TabsTrigger>
                <TabsTrigger value="direct"><Zap className="h-3.5 w-3.5 mr-1" />Direct Revenue</TabsTrigger>
              </TabsList>
              <TabsContent value="search" className="space-y-4 mt-4">
                <div>
                  <h4 className="text-sm font-semibold mb-2">SEO Content Angles</h4>
                  <ul className="space-y-1">{trafficData.search_traffic?.seo_angles?.map((a: string, i: number) => <li key={i} className="text-sm text-muted-foreground">• {a}</li>)}</ul>
                </div>
                <div>
                  <h4 className="text-sm font-semibold mb-2">YouTube Topics</h4>
                  <ul className="space-y-1">{trafficData.search_traffic?.youtube_topics?.map((t: string, i: number) => <li key={i} className="text-sm text-muted-foreground">• {t}</li>)}</ul>
                </div>
                <div>
                  <h4 className="text-sm font-semibold mb-2">Keyword Intent Ideas</h4>
                  <div className="space-y-2">
                    {trafficData.search_traffic?.keyword_intents?.map((k: any, i: number) => (
                      <div key={i} className="flex items-center justify-between p-2 rounded bg-muted/50 text-sm">
                        <span className="font-medium">{k.keyword}</span>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-xs">{k.intent}</Badge>
                          <Badge variant="outline" className="text-xs">{k.difficulty}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </TabsContent>
              <TabsContent value="authority" className="space-y-4 mt-4">
                <div>
                  <h4 className="text-sm font-semibold mb-2">Thought Leadership Themes</h4>
                  <ul className="space-y-1">{trafficData.authority_traffic?.thought_leadership?.map((t: string, i: number) => <li key={i} className="text-sm text-muted-foreground">• {t}</li>)}</ul>
                </div>
                <div>
                  <h4 className="text-sm font-semibold mb-2">Proof-Building Strategies</h4>
                  <ul className="space-y-1">{trafficData.authority_traffic?.proof_strategy?.map((s: string, i: number) => <li key={i} className="text-sm text-muted-foreground">• {s}</li>)}</ul>
                </div>
                <div className="bg-muted/50 p-3 rounded-lg">
                  <p className="text-xs text-muted-foreground mb-1">Case Study Plan</p>
                  <p className="text-sm">{trafficData.authority_traffic?.case_study_plan}</p>
                </div>
              </TabsContent>
              <TabsContent value="direct" className="space-y-4 mt-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-sm font-semibold flex items-center gap-1"><MessageSquare className="h-3.5 w-3.5" /> Cold DM Script</h4>
                    <Button size="sm" variant="ghost" onClick={() => copyToClipboard(trafficData.direct_revenue?.cold_dm_script || "")}><Copy className="h-3.5 w-3.5" /></Button>
                  </div>
                  <pre className="text-sm bg-muted/50 p-3 rounded-lg whitespace-pre-wrap font-sans">{trafficData.direct_revenue?.cold_dm_script}</pre>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-sm font-semibold flex items-center gap-1"><Mail className="h-3.5 w-3.5" /> Cold Email Template</h4>
                    <Button size="sm" variant="ghost" onClick={() => copyToClipboard(trafficData.direct_revenue?.cold_email_template || "")}><Copy className="h-3.5 w-3.5" /></Button>
                  </div>
                  <pre className="text-sm bg-muted/50 p-3 rounded-lg whitespace-pre-wrap font-sans">{trafficData.direct_revenue?.cold_email_template}</pre>
                </div>
                <div>
                  <h4 className="text-sm font-semibold mb-2">Lead Sources</h4>
                  <ul className="space-y-1">{trafficData.direct_revenue?.lead_sources?.map((s: string, i: number) => <li key={i} className="text-sm text-muted-foreground">• {s}</li>)}</ul>
                </div>
                <div className="bg-muted/50 p-3 rounded-lg">
                  <p className="text-xs text-muted-foreground mb-1">Outreach Formula</p>
                  <p className="text-sm">{trafficData.direct_revenue?.outreach_formula}</p>
                </div>
              </TabsContent>
            </Tabs>

            {!roadmapData && stage !== "complete" && (
              <Button onClick={() => runStage("execution_roadmap")} className="gradient-primary text-primary-foreground" disabled={loading}>
                Next: 30-Day Roadmap <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            )}
          </Card>
        </motion.div>
      )}

      {/* Execution Roadmap */}
      {roadmapData && (stage === "execution_roadmap" || stage === "complete") && !loading && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="p-6 space-y-5">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-primary" />
              <h2 className="font-display text-lg font-bold">30-Day Execution Roadmap</h2>
            </div>

            {roadmapData.critical_path && (
              <div className="bg-primary/5 border border-primary/20 rounded-lg p-3">
                <p className="text-xs font-medium text-primary mb-1">Critical Path</p>
                <p className="text-sm">{roadmapData.critical_path}</p>
              </div>
            )}

            <Accordion type="single" collapsible defaultValue="week-1">
              {roadmapData.weeks?.map((week: any) => (
                <AccordionItem key={week.week_number} value={`week-${week.week_number}`}>
                  <AccordionTrigger>
                    <div className="flex items-center gap-3">
                      <Badge className="gradient-primary text-primary-foreground">Week {week.week_number}</Badge>
                      <span className="font-semibold text-sm">{week.theme}</span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-3">
                      <div className="flex items-center gap-4 text-xs text-muted-foreground mb-3">
                        <span><strong>Objective:</strong> {week.objective}</span>
                        <span><strong>KPI:</strong> {week.kpi_target}</span>
                      </div>
                      {week.daily_tasks?.map((task: any) => (
                        <div key={task.day} className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                          <div className="flex-shrink-0 w-8 h-8 rounded-full gradient-primary flex items-center justify-center text-primary-foreground text-xs font-bold">
                            D{task.day}
                          </div>
                          <div className="flex-1">
                            <p className="text-sm font-medium">{task.task}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">Deliverable: {task.deliverable}</p>
                          </div>
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            {task.time_estimate}
                          </div>
                        </div>
                      ))}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>

            {roadmapData.success_metrics && (
              <div>
                <h4 className="text-sm font-semibold mb-2">Day 30 Success Metrics</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {roadmapData.success_metrics.map((m: string, i: number) => (
                    <div key={i} className="flex items-center gap-2 text-sm p-2 rounded bg-muted/50">
                      <CheckCircle2 className="h-3.5 w-3.5 text-primary flex-shrink-0" /> {m}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!contentData && stage !== "complete" && (
              <Button onClick={() => runStage("content_plan")} className="gradient-primary text-primary-foreground" disabled={loading}>
                Next: Content Planner <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            )}
          </Card>
        </motion.div>
      )}

      {/* Content Plan */}
      {contentData && (stage === "content_plan" || stage === "complete") && !loading && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="p-6 space-y-5">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              <h2 className="font-display text-lg font-bold">Content Planner</h2>
            </div>

            {contentData.summary && (
              <p className="text-sm text-muted-foreground bg-muted/50 p-3 rounded-lg">{contentData.summary}</p>
            )}

            <Tabs defaultValue="hooks" className="w-full">
              <TabsList className="flex flex-wrap h-auto gap-1">
                <TabsTrigger value="hooks">Hooks</TabsTrigger>
                <TabsTrigger value="calendar">Calendar</TabsTrigger>
                <TabsTrigger value="youtube">YouTube</TabsTrigger>
                <TabsTrigger value="carousels">Carousels</TabsTrigger>
                <TabsTrigger value="emails">Emails</TabsTrigger>
              </TabsList>
              <TabsContent value="hooks" className="mt-4">
                <div className="space-y-2">
                  {contentData.hooks?.map((h: string, i: number) => (
                    <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                      <p className="text-sm font-medium">"{h}"</p>
                      <Button size="sm" variant="ghost" onClick={() => copyToClipboard(h)}><Copy className="h-3.5 w-3.5" /></Button>
                    </div>
                  ))}
                </div>
              </TabsContent>
              <TabsContent value="calendar" className="mt-4">
                <div className="space-y-2">
                  {contentData.calendar?.slice(0, 14).map((c: any) => (
                    <div key={c.day} className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                      <Badge variant="outline" className="text-xs flex-shrink-0">Day {c.day}</Badge>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-0.5">
                          <Badge className="text-xs gradient-primary text-primary-foreground">{c.platform}</Badge>
                          <span className="text-xs text-muted-foreground">{c.type}</span>
                        </div>
                        <p className="text-sm font-medium">{c.title}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{c.caption}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </TabsContent>
              <TabsContent value="youtube" className="mt-4">
                <div className="space-y-2">
                  {contentData.youtube?.map((y: any, i: number) => (
                    <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                      <div>
                        <p className="text-sm font-medium">{y.title}</p>
                        <p className="text-xs text-muted-foreground">{y.format}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </TabsContent>
              <TabsContent value="carousels" className="mt-4">
                <div className="space-y-2">
                  {contentData.carousels?.map((c: any, i: number) => (
                    <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                      <div>
                        <p className="text-sm font-medium">{c.title}</p>
                        <p className="text-xs text-muted-foreground">{c.slides} slides • {c.platform}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </TabsContent>
              <TabsContent value="emails" className="mt-4">
                <div className="space-y-2">
                  {contentData.emails?.map((e: any, i: number) => (
                    <div key={i} className="p-3 rounded-lg bg-muted/50">
                      <p className="text-sm font-medium">{e.subject}</p>
                      <p className="text-xs text-muted-foreground">{e.purpose}</p>
                    </div>
                  ))}
                </div>
              </TabsContent>
            </Tabs>

            {contentData.leadMagnet && (
              <div className="border border-primary/20 rounded-lg p-4 bg-primary/5">
                <p className="text-xs font-medium text-primary mb-1">Lead Magnet Idea</p>
                <p className="text-sm font-semibold">{contentData.leadMagnet.title}</p>
                <p className="text-xs text-muted-foreground">{contentData.leadMagnet.format} — {contentData.leadMagnet.description}</p>
              </div>
            )}

            {!presellData && stage !== "complete" && (
              <Button onClick={() => runStage("presell_page")} className="gradient-primary text-primary-foreground" disabled={loading}>
                Next: Generate Pre-Sell Page <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            )}
          </Card>
        </motion.div>
      )}

      {/* Pre-Sell Page */}
      {presellData && (stage === "presell_page" || stage === "complete") && !loading && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Rocket className="h-5 w-5 text-primary" />
              <h2 className="font-display text-lg font-bold">Pre-Sell Landing Page</h2>
            </div>

            {/* Preview */}
            <div className="border border-border rounded-xl overflow-hidden">
              {/* Hero */}
              <div className="gradient-primary p-8 text-primary-foreground text-center">
                <h2 className="text-2xl md:text-3xl font-bold font-display mb-2">{presellData.headline}</h2>
                <p className="text-sm opacity-90 max-w-lg mx-auto">{presellData.subheadline}</p>
              </div>

              {/* Pain Section */}
              <div className="p-6">
                <h3 className="font-display font-bold text-lg mb-3">{presellData.pain_section?.title}</h3>
                <ul className="space-y-2">
                  {presellData.pain_section?.points?.map((p: string, i: number) => (
                    <li key={i} className="flex items-start gap-2 text-sm"><span className="text-destructive">✗</span> {p}</li>
                  ))}
                </ul>
              </div>

              {/* Solution */}
              <div className="p-6 bg-muted/30">
                <h3 className="font-display font-bold text-lg mb-2">{presellData.solution_section?.title}</h3>
                <p className="text-sm text-muted-foreground mb-3">{presellData.solution_section?.description}</p>
                <ul className="space-y-1.5">
                  {presellData.solution_section?.bullet_points?.map((b: string, i: number) => (
                    <li key={i} className="flex items-start gap-2 text-sm"><CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" /> {b}</li>
                  ))}
                </ul>
              </div>

              {/* Offer Breakdown */}
              <div className="p-6">
                <h3 className="font-display font-bold text-lg mb-3">{presellData.offer_breakdown?.title}</h3>
                <div className="space-y-2 mb-4">
                  {presellData.offer_breakdown?.items?.map((item: any, i: number) => (
                    <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                      <div>
                        <p className="text-sm font-medium">{item.name}</p>
                        <p className="text-xs text-muted-foreground">{item.description}</p>
                      </div>
                      <span className="text-sm font-bold text-primary">{item.value}</span>
                    </div>
                  ))}
                </div>
                <div className="text-center p-4 rounded-lg border border-primary/30 bg-primary/5">
                  <p className="text-sm text-muted-foreground line-through">{presellData.offer_breakdown?.total_value}</p>
                  <p className="text-2xl font-bold font-display gradient-text">{presellData.offer_breakdown?.actual_price}</p>
                </div>
              </div>

              {/* CTA */}
              <div className="p-6 text-center bg-muted/30">
                <h3 className="font-display font-bold text-lg mb-2">{presellData.cta_section?.title}</h3>
                <Button className="gradient-primary text-primary-foreground px-8 py-3 text-lg">{presellData.cta_section?.button_text}</Button>
                <p className="text-xs text-muted-foreground mt-2">{presellData.cta_section?.urgency_text}</p>
              </div>

              {/* FAQ */}
              <div className="p-6">
                <h3 className="font-display font-bold text-lg mb-3">FAQ</h3>
                <Accordion type="single" collapsible>
                  {presellData.faq?.map((f: any, i: number) => (
                    <AccordionItem key={i} value={`faq-${i}`}>
                      <AccordionTrigger className="text-sm">{f.question}</AccordionTrigger>
                      <AccordionContent><p className="text-sm text-muted-foreground">{f.answer}</p></AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </div>
            </div>

            <Button variant="outline" onClick={() => {
              const allText = `# ${presellData.headline}\n${presellData.subheadline}\n\n## ${presellData.pain_section?.title}\n${presellData.pain_section?.points?.join("\n")}\n\n## ${presellData.solution_section?.title}\n${presellData.solution_section?.description}\n${presellData.solution_section?.bullet_points?.join("\n")}\n\n## FAQ\n${presellData.faq?.map((f: any) => `Q: ${f.question}\nA: ${f.answer}`).join("\n\n")}`;
              copyToClipboard(allText);
            }}>
              <Copy className="h-4 w-4 mr-2" /> Copy All Copy
            </Button>
          </Card>
        </motion.div>
      )}

      {/* Complete */}
      {stage === "complete" && !loading && (
        <Card className="p-6 text-center gradient-primary text-primary-foreground rounded-xl">
          <CheckCircle2 className="h-10 w-10 mx-auto mb-3" />
          <h2 className="font-display text-xl font-bold mb-1">Growth Plan Complete!</h2>
          <p className="text-sm opacity-90 mb-4">Your complete revenue architecture is ready. Start executing from Week 1.</p>
          <Button variant="outline" className="bg-primary-foreground/10 border-primary-foreground/30 text-primary-foreground hover:bg-primary-foreground/20"
            onClick={() => { setStage("input"); setPlanId(null); setMarketData(null); setOfferData(null); setRevenueData(null); setTrafficData(null); setRoadmapData(null); setContentData(null); setPresellData(null); loadSavedPlans(); }}>
            Start New Plan
          </Button>
        </Card>
      )}
    </div>
  );
}
