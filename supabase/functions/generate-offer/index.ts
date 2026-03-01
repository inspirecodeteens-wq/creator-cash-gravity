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

    const { niche, product_type, target_audience, price, market_validation } = await req.json();
    if (!niche) return new Response(JSON.stringify({ error: "Niche is required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content: `You are an elite offer engineer. Convert products into high-converting outcome-based offers. Focus on:
- Core promise (specific transformation)
- Time-bound results
- Unique mechanism (what makes this different)
- Risk reversal (guarantee)
- Bonus stacking strategy
- Price anchoring and positioning
Do NOT sell features. Sell OUTCOMES and TRANSFORMATIONS.`
          },
          {
            role: "user",
            content: `Engineer a high-converting offer:
Niche: "${niche}"
Product: "${product_type || "Digital product"}"
Audience: "${target_audience || "Not specified"}"
Price: $${price || "TBD"}
${market_validation ? `Market Context: ${JSON.stringify(market_validation)}` : ""}

Create an irresistible offer that solves a painful problem and justifies the price.`
          }
        ],
        tools: [{
          type: "function",
          function: {
            name: "return_offer",
            description: "Return the engineered offer",
            parameters: {
              type: "object",
              properties: {
                offer_name: { type: "string", description: "Compelling offer name" },
                core_promise: { type: "string", description: "The specific transformation promise" },
                transformation: { type: "string", description: "Before → After transformation statement" },
                timeframe: { type: "string", description: "Time-bound result (e.g., '30 days')" },
                unique_mechanism: { type: "string", description: "What makes this approach unique" },
                guarantee: { type: "string", description: "Risk-reversal guarantee idea" },
                bonuses: { type: "array", items: { type: "object", properties: { name: { type: "string" }, value: { type: "string" }, description: { type: "string" } }, required: ["name", "value", "description"] }, description: "3-5 strategic bonuses" },
                price_positioning: { type: "string", description: "Why this price is a steal" },
                price_anchor: { type: "string", description: "Value comparison (e.g., '$5000 value for $97')" },
                objection_handlers: { type: "array", items: { type: "object", properties: { objection: { type: "string" }, response: { type: "string" } }, required: ["objection", "response"] }, description: "Top 5 objection handlers" },
                urgency_angle: { type: "string", description: "Ethical urgency/scarcity element" },
                one_liner: { type: "string", description: "One sentence pitch" },
              },
              required: ["offer_name", "core_promise", "transformation", "timeframe", "unique_mechanism", "guarantee", "bonuses", "price_positioning", "price_anchor", "objection_handlers", "urgency_angle", "one_liner"]
            }
          }
        }],
        tool_choice: { type: "function", function: { name: "return_offer" } },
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
    console.error("generate-offer error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
