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

    const { niche, product_type, target_audience, offer, traffic_strategy, revenue_math } = await req.json();
    if (!niche) return new Response(JSON.stringify({ error: "Niche is required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content: `You are an execution strategist. Create a 30-day roadmap broken into 4 weeks:
Week 1: Validation + Offer Setup
Week 2: Audience Capture  
Week 3: Lead Generation
Week 4: Sales Push
Each week must have daily tasks, clear deliverables, and KPI targets. NO motivational content. Pure execution.`
          },
          {
            role: "user",
            content: `Create 30-day execution roadmap:
Niche: "${niche}"
Product: "${product_type || "Digital product"}"
Audience: "${target_audience || "Not specified"}"
${offer ? `Offer: ${JSON.stringify(offer)}` : ""}
${traffic_strategy ? `Traffic Plan: ${JSON.stringify(traffic_strategy)}` : ""}
${revenue_math ? `Revenue Target: ${JSON.stringify(revenue_math)}` : ""}

Make it step-based execution. No fluff.`
          }
        ],
        tools: [{
          type: "function",
          function: {
            name: "return_roadmap",
            description: "Return 30-day roadmap",
            parameters: {
              type: "object",
              properties: {
                weeks: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      week_number: { type: "number" },
                      theme: { type: "string" },
                      objective: { type: "string" },
                      kpi_target: { type: "string" },
                      daily_tasks: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: {
                            day: { type: "number" },
                            task: { type: "string" },
                            deliverable: { type: "string" },
                            time_estimate: { type: "string" },
                          },
                          required: ["day", "task", "deliverable", "time_estimate"]
                        }
                      },
                    },
                    required: ["week_number", "theme", "objective", "kpi_target", "daily_tasks"]
                  }
                },
                success_metrics: { type: "array", items: { type: "string" }, description: "5 measurable success metrics for day 30" },
                critical_path: { type: "string", description: "Most important sequence of actions" },
              },
              required: ["weeks", "success_metrics", "critical_path"]
            }
          }
        }],
        tool_choice: { type: "function", function: { name: "return_roadmap" } },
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
    console.error("generate-roadmap error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
