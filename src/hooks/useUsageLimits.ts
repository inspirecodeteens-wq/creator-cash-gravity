import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";

export type ActionType =
  | "niche_analysis"
  | "ebook_create"
  | "ai_chat"
  | "ai_image"
  | "podcast_shorts"
  | "thumbnail_export"
  | "content_planner";

const PLAN_LIMITS: Record<string, Record<ActionType, number>> = {
  free: {
    niche_analysis: 2,
    ebook_create: 1,
    ai_chat: 10,
    ai_image: 5,
    podcast_shorts: 2,
    thumbnail_export: 3,
    content_planner: 1,
  },
  pro: {
    niche_analysis: 15,
    ebook_create: 5,
    ai_chat: 100,
    ai_image: 50,
    podcast_shorts: 10,
    thumbnail_export: 20,
    content_planner: 30,
  },
  business: {
    niche_analysis: 999999,
    ebook_create: 999999,
    ai_chat: 999999,
    ai_image: 999999,
    podcast_shorts: 999999,
    thumbnail_export: 999999,
    content_planner: 999999,
  },
};

const ACTION_LABELS: Record<ActionType, string> = {
  niche_analysis: "niche analyses",
  ebook_create: "eBooks",
  ai_chat: "AI chat messages",
  ai_image: "AI images",
  podcast_shorts: "podcast-to-shorts conversions",
  thumbnail_export: "thumbnail exports",
  content_planner: "content plans",
};

export function useUsageLimits() {
  const { session } = useAuth();
  const [plan, setPlan] = useState<string>("free");
  const [usage, setUsage] = useState<Record<ActionType, number>>({
    niche_analysis: 0,
    ebook_create: 0,
    ai_chat: 0,
    ai_image: 0,
    podcast_shorts: 0,
    thumbnail_export: 0,
    content_planner: 0,
  });
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    if (!session?.user?.id) { setLoading(false); return; }

    // Get plan
    const { data: profile } = await supabase
      .from("profiles")
      .select("plan, status, plan_expiry_date")
      .eq("id", session.user.id)
      .single();

    let currentPlan = "free";
    if (profile) {
      if (profile.status === "expired" || (profile.plan_expiry_date && new Date(profile.plan_expiry_date) < new Date())) {
        currentPlan = "free";
      } else {
        currentPlan = profile.plan;
      }
    }
    setPlan(currentPlan);

    // Get usage this month
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const { data: usageData } = await supabase
      .from("usage_tracking")
      .select("action_type")
      .eq("user_id", session.user.id)
      .gte("created_at", startOfMonth.toISOString());

    const counts: Record<string, number> = {};
    (usageData || []).forEach((row: any) => {
      counts[row.action_type] = (counts[row.action_type] || 0) + 1;
    });

    setUsage({
      niche_analysis: counts.niche_analysis || 0,
      ebook_create: counts.ebook_create || 0,
      ai_chat: counts.ai_chat || 0,
      ai_image: counts.ai_image || 0,
      podcast_shorts: counts.podcast_shorts || 0,
      thumbnail_export: counts.thumbnail_export || 0,
      content_planner: counts.content_planner || 0,
    });
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [session?.user?.id]);

  const checkLimit = (action: ActionType): boolean => {
    const limit = PLAN_LIMITS[plan]?.[action] ?? 0;
    const used = usage[action] ?? 0;
    if (used >= limit) {
      toast({
        title: "Usage Limit Reached",
        description: `You've used all ${limit} ${ACTION_LABELS[action]} this month. Upgrade your plan for more.`,
        variant: "destructive",
      });
      return false;
    }
    return true;
  };

  const trackUsage = async (action: ActionType) => {
    if (!session?.user?.id) return;
    await supabase.from("usage_tracking").insert({
      user_id: session.user.id,
      action_type: action,
    });
    setUsage((prev) => ({ ...prev, [action]: (prev[action] || 0) + 1 }));
  };

  const getLimit = (action: ActionType) => PLAN_LIMITS[plan]?.[action] ?? 0;
  const getUsed = (action: ActionType) => usage[action] ?? 0;
  const getRemaining = (action: ActionType) => Math.max(0, getLimit(action) - getUsed(action));
  const isUnlimited = plan === "business";

  return { plan, usage, loading, checkLimit, trackUsage, getLimit, getUsed, getRemaining, isUnlimited, refetch: fetchData };
}
