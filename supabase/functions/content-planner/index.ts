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

    const { niche, days } = await req.json();
    if (!niche) {
      return new Response(JSON.stringify({ error: "Niche is required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const planDays = days || 7;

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
            content: `You are a social media content strategist. Create a detailed ${planDays}-day content calendar for the given niche. Each day should have specific, actionable content ideas with platform recommendations.`,
          },
          {
            role: "user",
            content: `Create a ${planDays}-day content plan for the niche: "${niche}". Include varied content types across platforms.`,
          },
        ],
        tools: [{
          type: "function",
          function: {
            name: "return_content_plan",
            description: "Return the content plan",
            parameters: {
              type: "object",
              properties: {
                summary: { type: "string", description: "Brief strategy overview" },
                hooks: {
                  type: "array",
                  items: { type: "string" },
                  description: "10 viral short-form hooks"
                },
                carousels: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      title: { type: "string" },
                      slides: { type: "number" },
                      platform: { type: "string" },
                    },
                    required: ["title", "slides", "platform"]
                  },
                  description: "Carousel/slide ideas"
                },
                emails: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      subject: { type: "string" },
                      purpose: { type: "string" },
                    },
                    required: ["subject", "purpose"]
                  },
                  description: "Email sequence ideas"
                },
                youtube: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      title: { type: "string" },
                      format: { type: "string" },
                    },
                    required: ["title", "format"]
                  },
                  description: "YouTube video ideas"
                },
                calendar: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      day: { type: "number" },
                      platform: { type: "string" },
                      type: { type: "string" },
                      title: { type: "string" },
                      caption: { type: "string" },
                    },
                    required: ["day", "platform", "type", "title", "caption"]
                  },
                  description: "Day-by-day content calendar"
                },
                leadMagnet: {
                  type: "object",
                  properties: {
                    title: { type: "string" },
                    format: { type: "string" },
                    description: { type: "string" },
                  },
                  required: ["title", "format", "description"]
                },
              },
              required: ["summary", "hooks", "carousels", "emails", "youtube", "calendar", "leadMagnet"]
            }
          }
        }],
        tool_choice: { type: "function", function: { name: "return_content_plan" } },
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
      const parsed = typeof toolCall.function.arguments === "string"
        ? JSON.parse(toolCall.function.arguments)
        : toolCall.function.arguments;
      return new Response(JSON.stringify(parsed), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const content = data.choices?.[0]?.message?.content;
    if (content) {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) return new Response(jsonMatch[0], { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    throw new Error("Could not parse AI response");
  } catch (e) {
    console.error("content-planner error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
