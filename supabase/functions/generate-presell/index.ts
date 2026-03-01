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

    const { niche, product_type, target_audience, price, offer } = await req.json();
    if (!niche) return new Response(JSON.stringify({ error: "Niche is required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content: `You are a world-class copywriter. Generate a complete pre-sell landing page copy that tests demand before building. Include:
- Attention-grabbing headline
- Problem/pain section (make them feel the pain)
- Solution reveal
- Offer breakdown with bonuses
- Social proof angles
- CTA section
- FAQ
Write in a direct, conversational, high-converting style. No corporate speak.`
          },
          {
            role: "user",
            content: `Generate pre-sell landing page copy:
Niche: "${niche}"
Product: "${product_type || "Digital product"}"
Audience: "${target_audience || "Not specified"}"
Price: $${price || "TBD"}
${offer ? `Offer Details: ${JSON.stringify(offer)}` : ""}

Make it convert. Test demand before building.`
          }
        ],
        tools: [{
          type: "function",
          function: {
            name: "return_presell_page",
            description: "Return pre-sell page copy",
            parameters: {
              type: "object",
              properties: {
                headline: { type: "string", description: "Main headline" },
                subheadline: { type: "string", description: "Supporting subheadline" },
                pain_section: { type: "object", properties: { title: { type: "string" }, points: { type: "array", items: { type: "string" } } }, required: ["title", "points"] },
                solution_section: { type: "object", properties: { title: { type: "string" }, description: { type: "string" }, bullet_points: { type: "array", items: { type: "string" } } }, required: ["title", "description", "bullet_points"] },
                offer_breakdown: { type: "object", properties: { title: { type: "string" }, items: { type: "array", items: { type: "object", properties: { name: { type: "string" }, value: { type: "string" }, description: { type: "string" } }, required: ["name", "value", "description"] } }, total_value: { type: "string" }, actual_price: { type: "string" } }, required: ["title", "items", "total_value", "actual_price"] },
                testimonial_angles: { type: "array", items: { type: "object", properties: { persona: { type: "string" }, quote: { type: "string" } }, required: ["persona", "quote"] }, description: "3 social proof angles" },
                cta_section: { type: "object", properties: { title: { type: "string" }, button_text: { type: "string" }, urgency_text: { type: "string" } }, required: ["title", "button_text", "urgency_text"] },
                faq: { type: "array", items: { type: "object", properties: { question: { type: "string" }, answer: { type: "string" } }, required: ["question", "answer"] }, description: "5-7 FAQs" },
              },
              required: ["headline", "subheadline", "pain_section", "solution_section", "offer_breakdown", "testimonial_angles", "cta_section", "faq"]
            }
          }
        }],
        tool_choice: { type: "function", function: { name: "return_presell_page" } },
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
    console.error("generate-presell error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
