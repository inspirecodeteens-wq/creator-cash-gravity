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

    const { topic } = await req.json();
    if (!topic) {
      return new Response(JSON.stringify({ error: "Topic is required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content: `You are a niche market research analyst. When given a topic, analyze it and return EXACTLY 5 unique, specific micro-niches with real market data estimates. Each niche must be different and specific to the topic given.

Return a JSON object with this exact structure:
{
  "niches": [
    {
      "name": "Specific Micro-Niche Name",
      "demand": 85,
      "competition": "Low" | "Medium" | "High",
      "profit": "Low" | "Medium" | "High",
      "score": 88,
      "description": "Brief 1-sentence description"
    }
  ],
  "recommendation": {
    "best_niche": "Name of best niche",
    "format": "Recommended content format",
    "price_range": "$X-$Y",
    "reasoning": "2-3 sentence explanation"
  }
}

Demand should be 0-100, score should be calculated based on demand, competition (inverse), and profit potential. Be creative and specific - never give generic niches.`
          },
          { role: "user", content: `Analyze this topic and find 5 profitable micro-niches: ${topic}` },
        ],
        tools: [{
          type: "function",
          function: {
            name: "return_niche_analysis",
            description: "Return the niche analysis results",
            parameters: {
              type: "object",
              properties: {
                niches: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      name: { type: "string" },
                      demand: { type: "number" },
                      competition: { type: "string", enum: ["Low", "Medium", "High"] },
                      profit: { type: "string", enum: ["Low", "Medium", "High"] },
                      score: { type: "number" },
                      description: { type: "string" }
                    },
                    required: ["name", "demand", "competition", "profit", "score", "description"]
                  }
                },
                recommendation: {
                  type: "object",
                  properties: {
                    best_niche: { type: "string" },
                    format: { type: "string" },
                    price_range: { type: "string" },
                    reasoning: { type: "string" }
                  },
                  required: ["best_niche", "format", "price_range", "reasoning"]
                }
              },
              required: ["niches", "recommendation"]
            }
          }
        }],
        tool_choice: { type: "function", function: { name: "return_niche_analysis" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) return new Response(JSON.stringify({ error: "Rate limited. Try again shortly." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (response.status === 402) return new Response(JSON.stringify({ error: "AI credits exhausted." }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      const t = await response.text();
      console.error("AI error:", response.status, t);
      throw new Error("AI gateway error");
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    
    if (toolCall?.function?.arguments) {
      const parsed = typeof toolCall.function.arguments === "string" 
        ? JSON.parse(toolCall.function.arguments) 
        : toolCall.function.arguments;
      return new Response(JSON.stringify(parsed), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fallback: try parsing content as JSON
    const content = data.choices?.[0]?.message?.content;
    if (content) {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return new Response(jsonMatch[0], { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
    }

    throw new Error("Could not parse AI response");
  } catch (e) {
    console.error("niche-analysis error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
