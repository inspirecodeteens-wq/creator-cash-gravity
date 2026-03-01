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

    const { action, title, audience, chapters, chapterTitle, chapterIndex, existingContent } = await req.json();

    let systemPrompt = "";
    let userPrompt = "";

    if (action === "generate_structure") {
      systemPrompt = `You are a professional eBook outline creator. Generate a detailed eBook structure with chapter titles and brief descriptions.`;
      userPrompt = `Create an eBook structure for:
Title: ${title}
Target Audience: ${audience}

Return a JSON with this structure:
{
  "title": "${title}",
  "chapters": [
    { "title": "Chapter Title", "description": "Brief description of what this chapter covers", "estimatedWords": 1500 }
  ]
}
Generate 6-10 chapters that flow logically. Include Introduction and Conclusion.`;
    } else if (action === "generate_chapter") {
      systemPrompt = `You are a professional eBook writer. Write detailed, engaging, research-backed content. Use markdown formatting including **bold**, *italic*, bullet points, numbered lists, and headers. Write at least 800 words.`;
      userPrompt = `Write Chapter ${chapterIndex + 1}: "${chapterTitle}" for the eBook "${title}".
Target audience: ${audience}
${existingContent ? `\nExisting content to expand on:\n${existingContent}` : ""}

Write comprehensive, well-structured content with:
- Clear sections with ## subheadings
- **Bold** key concepts
- *Italic* for emphasis
- Bullet points for lists
- Practical examples and actionable advice
- Statistics or data points where relevant

Write at least 800 words of high-quality content.`;
    } else if (action === "improve") {
      systemPrompt = `You are a professional editor. Improve the given content while maintaining the same structure. Make it more engaging, clear, and professional. Use markdown formatting.`;
      userPrompt = `Improve this eBook chapter content:\n\n${existingContent}`;
    } else if (action === "expand") {
      systemPrompt = `You are a professional eBook writer. Expand the given content with more detail, examples, and depth. Use markdown formatting.`;
      userPrompt = `Expand this eBook chapter with more detail, examples, and insights:\n\n${existingContent}`;
    } else if (action === "simplify") {
      systemPrompt = `You are a professional editor. Simplify the given content to be more accessible while keeping key points. Use markdown formatting.`;
      userPrompt = `Simplify this content for a broader audience:\n\n${existingContent}`;
    } else {
      return new Response(JSON.stringify({ error: "Unknown action" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const body: any = {
      model: "google/gemini-3-flash-preview",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    };

    if (action === "generate_structure") {
      body.tools = [{
        type: "function",
        function: {
          name: "return_ebook_structure",
          description: "Return the eBook chapter structure",
          parameters: {
            type: "object",
            properties: {
              title: { type: "string" },
              chapters: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    title: { type: "string" },
                    description: { type: "string" },
                    estimatedWords: { type: "number" }
                  },
                  required: ["title", "description"]
                }
              }
            },
            required: ["title", "chapters"]
          }
        }
      }];
      body.tool_choice = { type: "function", function: { name: "return_ebook_structure" } };
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      if (response.status === 429) return new Response(JSON.stringify({ error: "Rate limited." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (response.status === 402) return new Response(JSON.stringify({ error: "AI credits exhausted." }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      throw new Error("AI gateway error");
    }

    const data = await response.json();

    if (action === "generate_structure") {
      const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
      if (toolCall?.function?.arguments) {
        const parsed = typeof toolCall.function.arguments === "string" ? JSON.parse(toolCall.function.arguments) : toolCall.function.arguments;
        return new Response(JSON.stringify(parsed), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
    }

    const content = data.choices?.[0]?.message?.content || "";
    return new Response(JSON.stringify({ content }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("generate-ebook error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
