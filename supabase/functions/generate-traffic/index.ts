import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const { niche, product_type, target_audience, offer, revenue_math } = await req.json();
    if (!niche) return new Response(JSON.stringify({ error: "Niche is required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content: `You are a traffic strategist focused on REVENUE, not vanity metrics. Generate 3 traffic lanes that can produce leads within 30 days:
Lane 1: Search Traffic (SEO, YouTube, keyword intent)
Lane 2: Authority Traffic (thought leadership, proof-building, case studies)  
Lane 3: Direct Revenue Traffic (cold DMs, cold emails, lead sourcing, outreach)
Every suggestion must be ACTIONABLE within this week. No "post consistently" generic advice.`
          },
          {
            role: "user",
            content: `Generate traffic strategy:
Niche: "${niche}"
Product: "${product_type || "Digital product"}"
Audience: "${target_audience || "Not specified"}"
${offer ? `Offer: ${JSON.stringify(offer)}` : ""}
${revenue_math ? `Revenue Target: ${JSON.stringify(revenue_math)}` : ""}

Focus on actions that generate leads within 30 days.`
          }
        ],
        tools: [{
          type: "function",
          function: {
            name: "return_traffic_strategy",
            description: "Return traffic strategy",
            parameters: {
              type: "object",
              properties: {
                search_traffic: {
                  type: "object",
                  properties: {
                    seo_angles: { type: "array", items: { type: "string" }, description: "5 SEO content angles" },
                    youtube_topics: { type: "array", items: { type: "string" }, description: "5 YouTube video topics" },
                    keyword_intents: { type: "array", items: { type: "object", properties: { keyword: { type: "string" }, intent: { type: "string" }, difficulty: { type: "string" } }, required: ["keyword", "intent", "difficulty"] }, description: "5 keyword intent ideas" },
                  },
                  required: ["seo_angles", "youtube_topics", "keyword_intents"]
                },
                authority_traffic: {
                  type: "object",
                  properties: {
                    thought_leadership: { type: "array", items: { type: "string" }, description: "5 thought leadership themes" },
                    proof_strategy: { type: "array", items: { type: "string" }, description: "3 proof-building strategies" },
                    case_study_plan: { type: "string", description: "Case study creation plan" },
                  },
                  required: ["thought_leadership", "proof_strategy", "case_study_plan"]
                },
                direct_revenue: {
                  type: "object",
                  properties: {
                    cold_dm_script: { type: "string", description: "Ready-to-use cold DM script" },
                    cold_email_template: { type: "string", description: "Cold email template" },
                    lead_sources: { type: "array", items: { type: "string" }, description: "5 specific lead sourcing methods" },
                    outreach_formula: { type: "string", description: "Personalized outreach formula" },
                  },
                  required: ["cold_dm_script", "cold_email_template", "lead_sources", "outreach_formula"]
                },
                priority_actions: { type: "array", items: { type: "string" }, description: "Top 5 actions to do THIS WEEK" },
              },
              required: ["search_traffic", "authority_traffic", "direct_revenue", "priority_actions"]
            }
          }
        }],
        tool_choice: { type: "function", function: { name: "return_traffic_strategy" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) return new Response(JSON.stringify({ error: "Rate limited." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (response.status === 402) return new Response(JSON.stringify({ error: "AI credits exhausted." }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      throw new Error("AI gateway error");
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (toolCall?.function?.arguments) {
      const parsed = typeof toolCall.function.arguments === "string" ? JSON.parse(toolCall.function.arguments) : toolCall.function.arguments;
      return new Response(JSON.stringify(parsed), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    throw new Error("Could not parse AI response");
  } catch (e) {
    console.error("generate-traffic error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
