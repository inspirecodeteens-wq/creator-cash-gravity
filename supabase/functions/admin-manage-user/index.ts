import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const adminPassword = Deno.env.get("ADMIN_PASSWORD")!;

    const body = await req.json();
    const { action, password } = body;

    // Verify admin password for all actions
    if (action === "verify_password") {
      if (password === adminPassword) {
        return json({ success: true });
      }
      return json({ error: "Invalid Credentials" }, 401);
    }

    // All other actions require password
    if (body._adminPass !== adminPassword) {
      return json({ error: "Unauthorized" }, 401);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    if (action === "get_users") {
      const { data: users, error } = await adminClient.from("profiles").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return json({ users });
    }

    if (action === "update_plan") {
      const { userId, plan, durationDays, customDate } = body;
      const now = new Date();

      if (plan === "free") {
        await adminClient.from("profiles").update({
          plan: "free", plan_start_date: null, plan_expiry_date: null, status: "expired",
        }).eq("id", userId);
      } else {
        const { data: profile } = await adminClient.from("profiles").select("plan_expiry_date").eq("id", userId).single();
        const baseDate = profile?.plan_expiry_date && new Date(profile.plan_expiry_date) > now
          ? new Date(profile.plan_expiry_date) : now;

        let expiryDate: string | null = null;
        if (customDate) {
          expiryDate = customDate;
        } else if (durationDays) {
          const expiry = new Date(baseDate);
          expiry.setDate(expiry.getDate() + durationDays);
          expiryDate = expiry.toISOString();
        }

        await adminClient.from("profiles").update({
          plan, plan_start_date: now.toISOString(), plan_expiry_date: expiryDate, status: "active",
        }).eq("id", userId);
      }
      return json({ success: true });
    }

    if (action === "check_expiry_all") {
      const now = new Date();
      await adminClient.from("profiles")
        .update({ plan: "free", status: "expired", plan_start_date: null, plan_expiry_date: null })
        .neq("plan", "free")
        .not("plan_expiry_date", "is", null)
        .lt("plan_expiry_date", now.toISOString());
      return json({ success: true });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    return json({ error: e.message }, 500);
  }
});
