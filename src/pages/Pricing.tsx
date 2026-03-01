import { useEffect, useState, useRef } from "react";
import { Check, Sparkles, Crown, Building2, Loader2, MessageSquare, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";

const plans = [
  {
    key: "free" as const,
    name: "Free",
    price: "$0",
    period: "/month",
    icon: Sparkles,
    description: "Best for beginners testing the platform.",
    features: [
      "2 niche analyses per month",
      "1 eBook (max 8 chapters)",
      "10 AI chat messages",
      "5 AI images",
      "2 podcast-to-shorts conversions",
      "3 thumbnail exports",
      "Watermarked PDF export",
      "Basic content planner (7 days)",
    ],
    highlighted: false,
  },
  {
    key: "pro" as const,
    name: "Pro",
    price: "$9",
    period: "/month",
    icon: Crown,
    description: "Best for creators building their business.",
    features: [
      "15 niche analyses",
      "5 eBooks/month",
      "100 AI chat messages",
      "50 AI images",
      "10 podcast-to-shorts conversions",
      "20 thumbnail exports",
      "Full 30-day content planner",
      "Monetization roadmap",
      "No watermark export",
      "Priority generation speed",
    ],
    highlighted: true,
  },
  {
    key: "business" as const,
    name: "Business",
    price: "$18",
    period: "/month",
    icon: Building2,
    description: "Best for agencies & serious creators.",
    features: [
      "Unlimited niche analyses",
      "Unlimited eBooks",
      "Unlimited AI chat",
      "Unlimited AI images",
      "Unlimited podcast-to-shorts",
      "Unlimited thumbnails",
      "Full content planner",
      "Advanced monetization roadmap",
      "Faster AI processing",
      "Commercial license",
      "Early feature access",
    ],
    highlighted: false,
  },
];

export default function Pricing() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [userPlan, setUserPlan] = useState<string>("free");
  const [planExpiry, setPlanExpiry] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!session?.user?.id) {
      setLoading(false);
      return;
    }
    supabase
      .from("profiles")
      .select("plan, plan_expiry_date, status")
      .eq("id", session.user.id)
      .single()
      .then(({ data }) => {
        if (data) {
          if (data.status === "expired" || (data.plan_expiry_date && new Date(data.plan_expiry_date) < new Date())) {
            setUserPlan("free");
          } else {
            setUserPlan(data.plan);
          }
          setPlanExpiry(data.plan_expiry_date);
        }
        setLoading(false);
      });
  }, [session?.user?.id]);

  const getCta = (planKey: string) => {
    if (planKey === userPlan) return "Current Plan";
    if (planKey === "free") return "Free Plan";
    return "Request Upgrade";
  };

  const isCurrent = (planKey: string) => planKey === userPlan;

  const handlePlanClick = (planKey: string) => {
    if (planKey === userPlan || planKey === "free") return;
    navigate("/upgrade-chat");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center">
        <h1 className="font-display text-3xl font-bold mb-2">Simple, Transparent Pricing</h1>
        <p className="text-muted-foreground">All features available in every plan. Only usage limits change.</p>
        {userPlan !== "free" && planExpiry && (
          <p className="text-sm text-primary mt-2">
            Your <span className="font-semibold capitalize">{userPlan}</span> plan is active until{" "}
            <span className="font-semibold">{new Date(planExpiry).toLocaleDateString()}</span>
          </p>
        )}
      </motion.div>

      <div className="grid md:grid-cols-3 gap-6">
        {plans.map((plan, i) => {
          const current = isCurrent(plan.key);
          return (
            <motion.div
              key={plan.name}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className={`rounded-2xl border p-6 flex flex-col relative ${
                current
                  ? "border-primary shadow-glow bg-card ring-2 ring-primary/20"
                  : plan.highlighted
                  ? "border-primary shadow-glow bg-card"
                  : "border-border bg-card shadow-soft"
              }`}
            >
              {current && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground text-xs font-semibold px-4 py-1 rounded-full">
                  Your Plan
                </div>
              )}
              {!current && plan.highlighted && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 gradient-primary text-primary-foreground text-xs font-semibold px-4 py-1 rounded-full">
                  Most Popular
                </div>
              )}
              <div className="flex items-center gap-2 mb-4">
                <plan.icon className={`h-5 w-5 ${current || plan.highlighted ? "text-primary" : "text-muted-foreground"}`} />
                <h3 className="font-display text-lg font-semibold">{plan.name}</h3>
              </div>
              <div className="mb-1">
                <span className="font-display text-4xl font-bold">{plan.price}</span>
                <span className="text-muted-foreground text-sm">{plan.period}</span>
              </div>
              <p className="text-sm text-muted-foreground mb-6">{plan.description}</p>
              <ul className="space-y-2.5 mb-8 flex-1">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm">
                    <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Button
                className={
                  current
                    ? "w-full bg-primary/10 text-primary hover:bg-primary/20 cursor-default"
                    : plan.key === "free"
                    ? "w-full"
                    : plan.highlighted
                    ? "w-full gradient-primary text-primary-foreground hover:opacity-90"
                    : "w-full"
                }
                variant={current ? "ghost" : plan.key === "free" ? "outline" : plan.highlighted ? "default" : "outline"}
                onClick={() => handlePlanClick(plan.key)}
                disabled={current || plan.key === "free"}
              >
                {getCta(plan.key)}
                {!current && plan.key !== "free" && <MessageSquare className="h-4 w-4 ml-2" />}
              </Button>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
