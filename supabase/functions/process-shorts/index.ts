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

    const { transcript, youtubeUrl } = await req.json();
    
    let contentToAnalyze = transcript;
    
    // If YouTube URL provided, use AI to analyze based on URL
    if (youtubeUrl && !transcript) {
      // We can't actually download YouTube videos, so we'll use AI to generate clips based on the URL/topic
      const urlResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "google/gemini-3-flash-preview",
          messages: [
            {
              role: "system",
              content: `You are a viral content strategist. Given a YouTube video URL, analyze what the video is likely about based on the URL and any context clues, then create 5 viral short-form clip suggestions that would work as standalone shorts from such a video.

For each clip:
- A catchy title
- The script/content for the short
- A viral hook (opening line)  
- Estimated duration (30s-60s)
- Virality score (0-100)
- Platform recommendation (TikTok, YouTube Shorts, Instagram Reels)
- Why this clip would go viral`
            },
            {
              role: "user",
              content: `Analyze this YouTube video and suggest 5 viral short-form clips: ${youtubeUrl}`
            },
          ],
          tools: [{
            type: "function",
            function: {
              name: "return_clips",
              description: "Return extracted viral clips",
              parameters: {
                type: "object",
                properties: {
                  clips: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        title: { type: "string" },
                        hook: { type: "string" },
                        content: { type: "string" },
                        duration: { type: "string" },
                        score: { type: "number" },
                        platform: { type: "string" },
                        reason: { type: "string" }
                      },
                      required: ["title", "hook", "content", "duration", "score", "platform", "reason"]
                    }
                  },
                  summary: { type: "string" }
                },
                required: ["clips", "summary"]
              }
            }
          }],
          tool_choice: { type: "function", function: { name: "return_clips" } },
        }),
      });

      if (!urlResponse.ok) {
        if (urlResponse.status === 429) return new Response(JSON.stringify({ error: "Rate limited." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        if (urlResponse.status === 402) return new Response(JSON.stringify({ error: "AI credits exhausted." }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        throw new Error("AI gateway error");
      }

      const urlData = await urlResponse.json();
      const toolCall = urlData.choices?.[0]?.message?.tool_calls?.[0];
      if (toolCall?.function?.arguments) {
        const parsed = typeof toolCall.function.arguments === "string" ? JSON.parse(toolCall.function.arguments) : toolCall.function.arguments;
        return new Response(JSON.stringify(parsed), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      
      const content = urlData.choices?.[0]?.message?.content;
      if (content) {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) return new Response(jsonMatch[0], { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      throw new Error("Could not parse AI response");
    }

    if (!contentToAnalyze || contentToAnalyze.trim().length < 50) {
      return new Response(JSON.stringify({ error: "Provide a transcript of at least 50 characters or a YouTube URL" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content: `You are a viral content strategist specializing in turning long-form podcast/video content into viral short-form clips. Analyze the transcript and identify the most engaging, shareable moments.

For each clip, identify:
- A catchy title
- The exact text segment to use
- A viral hook (opening line)
- Estimated duration
- Virality score (0-100)
- Platform recommendation (TikTok, YouTube Shorts, Instagram Reels)
- Why this segment would go viral`
          },
          {
            role: "user",
            content: `Analyze this transcript and extract 5 viral short-form clips:\n\n${contentToAnalyze.slice(0, 8000)}`
          },
        ],
        tools: [{
          type: "function",
          function: {
            name: "return_clips",
            description: "Return extracted viral clips",
            parameters: {
              type: "object",
              properties: {
                clips: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      title: { type: "string" },
                      hook: { type: "string" },
                      content: { type: "string" },
                      duration: { type: "string" },
                      score: { type: "number" },
                      platform: { type: "string" },
                      reason: { type: "string" }
                    },
                    required: ["title", "hook", "content", "duration", "score", "platform", "reason"]
                  }
                },
                summary: { type: "string" }
              },
              required: ["clips", "summary"]
            }
          }
        }],
        tool_choice: { type: "function", function: { name: "return_clips" } },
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

    const content = data.choices?.[0]?.message?.content;
    if (content) {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) return new Response(jsonMatch[0], { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    throw new Error("Could not parse AI response");
  } catch (e) {
    console.error("process-shorts error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
