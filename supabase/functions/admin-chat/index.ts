import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const adminPassword = Deno.env.get("ADMIN_PASSWORD")!;

    const body = await req.json();
    const { action, _adminPass } = body;

    // Admin actions require password
    if (action === "admin_send_message") {
      if (_adminPass !== adminPassword) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const adminClient = createClient(supabaseUrl, serviceRoleKey);
      const { userId, message } = body;
      const { error } = await adminClient.from("chat_messages").insert({
        user_id: userId,
        sender_role: "admin",
        message,
      });
      if (error) throw error;
      return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (action === "admin_get_conversations") {
      if (_adminPass !== adminPassword) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const adminClient = createClient(supabaseUrl, serviceRoleKey);
      // Get all unique user conversations with latest message
      const { data: messages, error } = await adminClient
        .from("chat_messages")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;

      // Group by user_id
      const conversationsMap = new Map<string, any>();
      for (const msg of messages || []) {
        if (!conversationsMap.has(msg.user_id)) {
          conversationsMap.set(msg.user_id, {
            user_id: msg.user_id,
            last_message: msg.message,
            last_at: msg.created_at,
            unread: 0,
            messages: [],
          });
        }
        conversationsMap.get(msg.user_id)!.messages.push(msg);
        if (msg.sender_role === "user" && !msg.read) {
          conversationsMap.get(msg.user_id)!.unread++;
        }
      }

      // Get user profiles
      const userIds = Array.from(conversationsMap.keys());
      if (userIds.length > 0) {
        const { data: profiles } = await adminClient
          .from("profiles")
          .select("id, name, email, plan")
          .in("id", userIds);
        for (const p of profiles || []) {
          if (conversationsMap.has(p.id)) {
            conversationsMap.get(p.id)!.profile = p;
          }
        }
      }

      const conversations = Array.from(conversationsMap.values())
        .sort((a, b) => new Date(b.last_at).getTime() - new Date(a.last_at).getTime());

      return new Response(JSON.stringify({ conversations }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (action === "admin_mark_read") {
      if (_adminPass !== adminPassword) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const adminClient = createClient(supabaseUrl, serviceRoleKey);
      const { userId } = body;
      await adminClient.from("chat_messages").update({ read: true }).eq("user_id", userId).eq("sender_role", "user");
      return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({ error: "Unknown action" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("admin-chat error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
