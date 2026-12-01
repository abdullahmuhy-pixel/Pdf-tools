// Penwise AI proxy (function name: bookdesk-ai, inside the Ace Supabase project).
//  - Docs AI tools (no org_id): requests count against the caller's plan.
//  - Books (org_id): the caller must be a member; requests count against the workspace owner's plan.
// Monthly AI requests per plan: Free 10, Pro 150, Business 1000 (override with PENWISE_LIMIT_FREE / _PRO / _BUSINESS).
// Drafting a contract (task docs-draft) needs Pro or Business.
// Calls Claude with the server-side key and logs usage in bd_ai_usage (billed_to = whose allowance was used).
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

const LIMITS: Record<string, number> = {
  free: Number(Deno.env.get("PENWISE_LIMIT_FREE") || "10"),
  pro: Number(Deno.env.get("PENWISE_LIMIT_PRO") || "150"),
  business: Number(Deno.env.get("PENWISE_LIMIT_BUSINESS") || "1000"),
};
const PLAN_NAME: Record<string, string> = { free: "Free", pro: "Pro", business: "Business" };
async function planOf(admin: any, uid: string): Promise<string> {
  const { data } = await admin.from("bd_plans").select("plan, expires_at").eq("user_id", uid).maybeSingle();
  if (!data) return "free";
  if (data.expires_at && new Date(data.expires_at).getTime() + 3 * 86400000 < Date.now()) return "free";
  return LIMITS[data.plan] != null ? data.plan : "free";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const apiKey = Deno.env.get("BOOKDESK_ANTHROPIC_API_KEY") || Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) return json({ error: "AI is not set up yet. Add the BOOKDESK_ANTHROPIC_API_KEY (or ANTHROPIC_API_KEY) secret in Supabase." }, 503);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  const user = userData?.user;
  if (userErr || !user) return json({ error: "Please sign in again." }, 401);

  let body: any;
  try { body = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
  const orgId = String(body?.org_id || "");
  const task = String(body?.task || "general").slice(0, 40);
  const content = body?.content;
  const personal = !orgId;
  if (!personal && !/^[0-9a-f-]{36}$/i.test(orgId)) return json({ error: "Bad workspace" }, 400);
  if (!Array.isArray(content) || content.length < 1 || content.length > 5) return json({ error: "Bad request" }, 400);
  for (const b of content) {
    if (!b || !["text", "image", "document"].includes(b.type)) return json({ error: "Unsupported content" }, 400);
  }

  let billedTo = user.id;
  if (!personal) {
    const { data: member } = await admin.from("bd_members").select("role").eq("org_id", orgId).eq("user_id", user.id).maybeSingle();
    if (!member) return json({ error: "You are not a member of this workspace." }, 403);
    const { data: owner } = await admin.from("bd_members").select("user_id").eq("org_id", orgId).eq("role", "owner").maybeSingle();
    if (owner?.user_id) billedTo = owner.user_id;
  }
  const plan = await planOf(admin, billedTo);
  const own = billedTo === user.id;
  if (task === "docs-draft" && plan === "free") {
    return json({ error: "Drafting contracts is part of Penwise Pro.", code: "plan_required", need: "pro", plan }, 402);
  }
  const limit = LIMITS[plan];
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const { count } = await admin.from("bd_ai_usage").select("id", { count: "exact", head: true })
    .eq("billed_to", billedTo).gte("created_at", monthStart.toISOString());
  if ((count || 0) >= limit) {
    return json({
      error: own
        ? `You have used all ${limit} AI requests in your ${PLAN_NAME[plan]} plan this month. They reset on the 1st${plan === "business" ? "" : ", or upgrade for more"}.`
        : `This workspace's owner has used all ${limit} AI requests in their ${PLAN_NAME[plan]} plan this month. Ask them to upgrade, or wait until the 1st.`,
      code: "limit", plan, limit, own,
    }, 429);
  }

  const maxTokens = Math.min(Math.max(Number(body?.max_tokens) || 4000, 16), 16000);
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: Deno.env.get("BOOKDESK_MODEL") || "claude-sonnet-5-5",
      max_tokens: maxTokens,
      messages: [{ role: "user", content }],
    }),
  });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok) return json({ error: j?.error?.message || `AI error ${r.status}` }, 502);

  await admin.from("bd_ai_usage").insert({
    org_id: personal ? null : orgId, user_id: user.id, billed_to: billedTo, task,
    input_tokens: j?.usage?.input_tokens || 0, output_tokens: j?.usage?.output_tokens || 0,
  });
  const text = (j.content || []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
  return json({ text, stop_reason: j.stop_reason, remaining: own ? Math.max(0, limit - (count || 0) - 1) : undefined, plan });
});
