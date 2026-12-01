// Paystack webhook for Penwise website subscriptions (function name: penwise-paystack, verify_jwt OFF: Paystack calls it).
// Every call is checked with the x-paystack-signature HMAC (SHA-512 of the body with PAYSTACK_SECRET_KEY).
// Set the webhook URL in Paystack → Settings → API Keys & Webhooks to:
//   https://<project>.supabase.co/functions/v1/penwise-paystack
import { createClient } from "npm:@supabase/supabase-js@2";

const env = (k: string) => Deno.env.get(k) || "";
const PRODUCTS = ["penwise_pro_monthly", "penwise_pro_yearly", "penwise_business_monthly", "penwise_business_yearly"];
const planFor = (planCode: string) => PRODUCTS.find((p) => env("PAYSTACK_PLAN_" + p.replace(/^penwise_/, "").toUpperCase()) === planCode);

async function hmac512(key: string, body: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(body)));
  return [...sig].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("ok");
  const raw = await req.text();
  const secret = env("PAYSTACK_SECRET_KEY");
  if (!secret || (req.headers.get("x-paystack-signature") || "") !== await hmac512(secret, raw)) return new Response("bad signature", { status: 401 });
  let ev: any; try { ev = JSON.parse(raw); } catch { return new Response("bad json", { status: 400 }); }
  const d = ev.data || {};
  const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  const customer = d.customer?.customer_code ? "paystack:" + d.customer.customer_code : "";

  // Find the Penwise user: from checkout metadata, else from the stored customer code, else by email
  let uid: string = d.metadata?.user_id || "";
  if (!uid && customer) uid = (await admin.from("bd_plans").select("user_id").eq("external_id", customer).maybeSingle()).data?.user_id || "";
  if (!uid && d.customer?.email) {
    const { data } = await admin.rpc("bd_user_id_by_email", { p_email: String(d.customer.email).toLowerCase() });
    uid = data || "";
  }
  if (!uid) return new Response("no user", { status: 200 });
  const { data: row } = await admin.from("bd_plans").select("*").eq("user_id", uid).maybeSingle();

  if (ev.event === "charge.success" && d.plan?.plan_code) {
    if (d.reference && row?.meta?.last_ref === d.reference) return new Response("duplicate");
    const pid = planFor(d.plan.plan_code) || d.metadata?.product_id;
    if (!pid || !PRODUCTS.includes(pid)) return new Response("unknown plan", { status: 200 });
    const days = pid.endsWith("yearly") ? 366 : 31;
    // A renewal extends from the end of the current paid period (never from the past)
    const start = Math.max(Date.now(), row?.source === "web" && row?.expires_at ? new Date(row.expires_at).getTime() : 0);
    await admin.from("bd_plans").upsert({
      user_id: uid, plan: pid.includes("business") ? "business" : "pro", source: "web", product_id: pid,
      external_id: customer || row?.external_id || null, expires_at: new Date(start + days * 86400000).toISOString(),
      auto_renew: true, meta: { ...(row?.meta || {}), last_ref: d.reference || null }, updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
  } else if (ev.event === "subscription.create" && d.subscription_code) {
    // This can arrive before or after charge.success
    const meta = { ...(row?.meta || {}), subscription_code: d.subscription_code, email_token: d.email_token };
    if (row) await admin.from("bd_plans").update({ meta, external_id: customer || row.external_id }).eq("user_id", uid);
    else await admin.from("bd_plans").insert({ user_id: uid, plan: "free", source: "web", meta, external_id: customer || null });
  } else if (["subscription.not_renew", "subscription.disable"].includes(ev.event)) {
    if (row?.source === "web") await admin.from("bd_plans").update({ auto_renew: false, updated_at: new Date().toISOString() }).eq("user_id", uid);
  }
  return new Response("ok");
});
