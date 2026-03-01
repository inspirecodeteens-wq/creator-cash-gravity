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

    const { niche, product_type, target_audience, price } = await req.json();
    if (!niche) return new Response(JSON.stringify({ error: "Niche is required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content: `You are a brutally honest market analyst. Analyze monetization potential of a niche. Focus on:
- Real market demand (not hype)
- Paid pain points people actually spend money on
- Target segment with highest buying intent
- Competition saturation
- Realistic monetization difficulty
Give an HONEST recommendation: Proceed, Reposition, or Avoid. No motivational fluff.`
          },
          {
            role: "user",
            content: `Analyze this market opportunity:
Niche: "${niche}"
${product_type ? `Product Type: "${product_type}"` : ""}
${target_audience ? `Target Audience: "${target_audience}"` : ""}
${price ? `Price Point: $${price}` : ""}

Be specific and data-driven.`
          }
        ],
        tools: [{
          type: "function",
          function: {
            name: "return_market_validation",
            description: "Return structured market validation",
            parameters: {
              type: "object",
              properties: {
                demand_level: { type: "string", enum: ["Very High", "High", "Medium", "Low", "Very Low"] },
                demand_score: { type: "number", description: "1-100 score" },
                competition_level: { type: "string", enum: ["Saturated", "High", "Medium", "Low", "Blue Ocean"] },
                competition_score: { type: "number", description: "1-100 (higher = more competitive)" },
                buying_intent_score: { type: "number", description: "1-100 score" },
                monetization_difficulty: { type: "string", enum: ["Very Easy", "Easy", "Medium", "Hard", "Very Hard"] },
                recommendation: { type: "string", enum: ["Proceed", "Reposition", "Avoid"] },
                recommendation_reason: { type: "string", description: "2-3 sentence honest explanation" },
                top_pain_points: { type: "array", items: { type: "string" }, description: "Top 5 paid pain points" },
                best_target_segment: { type: "string", description: "Most profitable segment" },
                pricing_insight: { type: "string", description: "Pricing strategy advice" },
                risks: { type: "array", items: { type: "string" }, description: "Top 3 risks" },
                opportunities: { type: "array", items: { type: "string" }, description: "Top 3 opportunities" },
              },
              required: ["demand_level", "demand_score", "competition_level", "competition_score", "buying_intent_score", "monetization_difficulty", "recommendation", "recommendation_reason", "top_pain_points", "best_target_segment", "pricing_insight", "risks", "opportunities"]
            }
          }
        }],
        tool_choice: { type: "function", function: { name: "return_market_validation" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) return new Response(JSON.stringify({ error: "Rate limited. Try again in a moment." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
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
    console.error("validate-market error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
