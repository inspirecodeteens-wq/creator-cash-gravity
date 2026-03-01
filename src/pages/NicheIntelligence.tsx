import { useState } from "react";
import { Brain, Search, TrendingUp, Target, DollarSign, Zap, ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { useUsageLimits } from "@/hooks/useUsageLimits";
import { useNavigate } from "react-router-dom";

type Niche = {
  name: string;
  demand: number;
  competition: string;
  profit: string;
  score: number;
  description: string;
};

type Recommendation = {
  best_niche: string;
  format: string;
  price_range: string;
  reasoning: string;
};

export default function NicheIntelligence() {
  const [topic, setTopic] = useState("");
  const [niches, setNiches] = useState<Niche[]>([]);
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [loading, setLoading] = useState(false);
  const { checkLimit, trackUsage, getRemaining, isUnlimited } = useUsageLimits();
  const navigate = useNavigate();

  const handleAnalyze = async () => {
    if (!topic.trim()) { toast({ title: "Enter a topic", variant: "destructive" }); return; }
    if (!checkLimit("niche_analysis")) return;

    setLoading(true);
    setNiches([]);
    setRecommendation(null);
    try {
      const { data, error } = await supabase.functions.invoke("niche-analysis", { body: { topic } });
      if (error) throw error;
      if (data?.error) { toast({ title: "Analysis failed", description: data.error, variant: "destructive" }); return; }
      if (data?.niches) {
        setNiches(data.niches);
        setRecommendation(data.recommendation);
        await trackUsage("niche_analysis");
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center gap-3 mb-2">
          <div className="gradient-primary rounded-lg p-2">
            <Brain className="h-5 w-5 text-primary-foreground" />
          </div>
          <h1 className="font-display text-2xl font-bold">Niche Intelligence Engine</h1>
        </div>
        <p className="text-muted-foreground">Enter a topic to discover profitable micro-niches with AI analysis.</p>
        {!isUnlimited && (
          <p className="text-xs text-muted-foreground mt-1">{getRemaining("niche_analysis")} analyses remaining this month</p>
        )}
      </motion.div>

      <div className="flex gap-3">
        <Input placeholder="Enter a topic (e.g. productivity, fitness, AI)..." value={topic} onChange={(e) => setTopic(e.target.value)} className="text-base" onKeyDown={(e) => e.key === "Enter" && handleAnalyze()} />
        <Button onClick={handleAnalyze} disabled={loading || !topic.trim()} className="gradient-primary text-primary-foreground px-6 hover:opacity-90">
          {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Search className="h-4 w-4 mr-2" />}
          {loading ? "Analyzing..." : "Analyze"}
        </Button>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">AI is analyzing "{topic}" for profitable niches...</p>
          </div>
        </div>
      )}

      {niches.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
          <h2 className="font-display text-lg font-semibold">Top 5 Micro-Niches for "{topic}"</h2>
          <div className="space-y-3">
            {niches.map((niche, i) => (
              <motion.div key={niche.name} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.1 }}
                className="rounded-xl border border-border bg-card p-5 shadow-soft flex items-center justify-between gap-4">
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <span className="gradient-primary text-primary-foreground text-sm font-bold w-8 h-8 rounded-lg flex items-center justify-center shrink-0">{i + 1}</span>
                  <div className="min-w-0">
                    <h3 className="font-medium truncate">{niche.name}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{niche.description}</p>
                    <div className="flex gap-4 mt-1.5 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><TrendingUp className="h-3 w-3" /> Demand: {niche.demand}%</span>
                      <span className="flex items-center gap-1"><Target className="h-3 w-3" /> {niche.competition}</span>
                      <span className="flex items-center gap-1"><DollarSign className="h-3 w-3" /> {niche.profit}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 text-sm font-semibold">
                  <Zap className="h-4 w-4 text-accent" />
                  {niche.score}
                </div>
              </motion.div>
            ))}
          </div>

          {recommendation && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}
              className="rounded-xl border border-border bg-card p-6 shadow-soft">
              <h3 className="font-display font-semibold mb-3">🎯 AI Recommendation</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Best niche: <strong className="text-foreground">{recommendation.best_niche}</strong>.
                Recommended format: <strong className="text-foreground">{recommendation.format}</strong> priced at{" "}
                <strong className="text-foreground">{recommendation.price_range}</strong>.
              </p>
              <p className="text-sm text-muted-foreground mb-4">{recommendation.reasoning}</p>
              <Button onClick={() => navigate("/ebook")} className="gradient-primary text-primary-foreground hover:opacity-90">
                Generate {recommendation.format} <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </motion.div>
          )}
        </motion.div>
      )}
    </div>
  );
}
