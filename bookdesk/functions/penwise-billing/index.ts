// Penwise billing (function name: penwise-billing, verify_jwt on). Body {action, ...}:
//  status                         → the caller's plan, AI use this month and workspace limits
//  play_verify {product_id, token}→ check a Google Play subscription and switch the plan on
//  web_checkout {product_id}      → start a Paystack checkout on the website; returns {url}
//  web_manage                     → Paystack page to change card or cancel; returns {url}
//  apple_verify {transaction_id}  → check an App Store subscription (iPhone app) and switch the plan on
// Secrets: GOOGLE_PLAY_SERVICE_ACCOUNT (JSON key), PLAY_PACKAGE_NAME, PAYSTACK_SECRET_KEY, PAYSTACK_PLAN_<PRODUCT> (e.g.
// PAYSTACK_PLAN_PRO_MONTHLY), APPLE_ISSUER_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY (App Store Connect API key, .p8), APPLE_BUNDLE_ID.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const env = (k: string) => Deno.env.get(k) || "";

export const PRODUCTS: Record<string, { plan: string; days: number }> = {
  penwise_pro_monthly: { plan: "pro", days: 31 },
  penwise_pro_yearly: { plan: "pro", days: 366 },
  penwise_business_monthly: { plan: "business", days: 31 },
  penwise_business_yearly: { plan: "business", days: 366 },
};
const LIMITS: Record<string, number> = {
  free: Number(env("PENWISE_LIMIT_FREE") || "10"),
  pro: Number(env("PENWISE_LIMIT_PRO") || "150"),
  business: Number(env("PENWISE_LIMIT_BUSINESS") || "1000"),
};
const WORKSPACES: Record<string, number> = { free: 1, pro: 3, business: 25 };

// ── helpers ──
const b64url = (buf: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof buf === "string" ? new TextEncoder().encode(buf) : new Uint8Array(buf as ArrayBuffer);
  let s = ""; for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const pemToDer = (pem: string) => {
  const b = atob(pem.replace(/-----[^-]+-----/g, "").replace(/\\n/g, "").replace(/\s+/g, ""));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
};
async function signJwt(header: object, payload: object, pem: string, alg: "RS256" | "ES256") {
  const key = await crypto.subtle.importKey("pkcs8", pemToDer(pem),
    alg === "RS256" ? { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" } : { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const data = b64url(JSON.stringify(header)) + "." + b64url(JSON.stringify(payload));
  const sig = await crypto.subtle.sign(alg === "RS256" ? { name: "RSASSA-PKCS1-v1_5" } : { name: "ECDSA", hash: "SHA-256" },
    key, new TextEncoder().encode(data));
  return data + "." + b64url(sig);
}
async function setPlan(admin: any, uid: string, row: Record<string, unknown>) {
  const ext = row.external_id as string | undefined;
  if (ext) {
    const { data: other } = await admin.from("bd_plans").select("user_id").eq("external_id", ext).maybeSingle();
    if (other && other.user_id !== uid) return "This purchase belongs to another Penwise account. Sign in with that account to use it.";
  }
  const { error } = await admin.from("bd_plans").upsert({ user_id: uid, ...row, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  return error ? "Could not save your plan." : "";
}

// ── Google Play ──
async function googleToken() {
  const sa = JSON.parse(env("GOOGLE_PLAY_SERVICE_ACCOUNT") || "{}");
  if (!sa.client_email || !sa.private_key) throw new Error("Google Play billing is not set up on the server yet.");
  const now = Math.floor(Date.now() / 1000);
  const assertion = await signJwt({ alg: "RS256", typ: "JWT" }, {
    iss: sa.client_email, scope: "https://www.googleapis.com/auth/androidpublisher",
    aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600,
  }, sa.private_key, "RS256");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error("Google sign-in failed: " + (j.error_description || j.error || r.status));
  return j.access_token as string;
}
async function playCheck(admin: any, uid: string, productId: string, token: string) {
  const pkg = env("PLAY_PACKAGE_NAME") || "com.abdullahmuhy.penwise";
  const at = await googleToken();
  const base = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/purchases`;
  const r = await fetch(`${base}/subscriptionsv2/tokens/${encodeURIComponent(token)}`, { headers: { Authorization: "Bearer " + at } });
  const s: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error("Google could not confirm this purchase.");
  const item = (s.lineItems || []).find((l: any) => PRODUCTS[l.productId]) || (s.lineItems || [])[0] || {};
  const pid = item.productId || productId;
  const prod = PRODUCTS[pid];
  if (!prod) throw new Error("Unknown product.");
  const active = ["SUBSCRIPTION_STATE_ACTIVE", "SUBSCRIPTION_STATE_IN_GRACE_PERIOD", "SUBSCRIPTION_STATE_CANCELED"].includes(s.subscriptionState);
  const expires = item.expiryTime ? new Date(item.expiryTime) : new Date();
  if (s.acknowledgementState === "ACKNOWLEDGEMENT_STATE_PENDING") {
    await fetch(`${base}/subscriptions/${pid}/tokens/${encodeURIComponent(token)}:acknowledge`, {
      method: "POST", headers: { Authorization: "Bearer " + at, "content-type": "application/json" }, body: "{}",
    });
  }
  if (s.linkedPurchaseToken) await admin.from("bd_plans").update({ external_id: null }).eq("external_id", "play:" + s.linkedPurchaseToken);
  if (!active || expires.getTime() < Date.now() - 3 * 86400000) return { plan: "free", note: "This subscription has ended." };
  const err = await setPlan(admin, uid, {
    plan: prod.plan, source: "play", product_id: pid, external_id: "play:" + token, expires_at: expires.toISOString(),
    auto_renew: !!item.autoRenewingPlan?.autoRenewEnabled, meta: { token },
  });
  if (err) throw new Error(err);
  return { plan: prod.plan, expires_at: expires.toISOString() };
}

// ── Apple App Store (iPhone app) ──
async function appleCheck(admin: any, uid: string, transactionId: string) {
  if (!env("APPLE_PRIVATE_KEY") || !env("APPLE_ISSUER_ID") || !env("APPLE_KEY_ID")) throw new Error("App Store billing is not set up on the server yet.");
  const now = Math.floor(Date.now() / 1000);
  const jwt = await signJwt({ alg: "ES256", kid: env("APPLE_KEY_ID"), typ: "JWT" },
    { iss: env("APPLE_ISSUER_ID"), iat: now, exp: now + 1200, aud: "appstoreconnect-v1", bid: env("APPLE_BUNDLE_ID") || "com.abdullahmuhy.penwise" },
    env("APPLE_PRIVATE_KEY"), "ES256");
  let info: any = null;
  for (const host of ["https://api.storekit.itunes.apple.com", "https://api.storekit-sandbox.itunes.apple.com"]) {
    const r = await fetch(`${host}/inApps/v1/subscriptions/${encodeURIComponent(transactionId)}`, { headers: { Authorization: "Bearer " + jwt } });
    if (r.ok) { info = await r.json(); break; }
  }
  if (!info) throw new Error("Apple could not confirm this purchase.");
  const decode = (jws: string) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(jws.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))));
  let best: any = null;
  for (const g of info.data || []) for (const t of g.lastTransactions || []) {
    const tx = decode(t.signedTransactionInfo), rn = t.signedRenewalInfo ? decode(t.signedRenewalInfo) : {};
    if (!PRODUCTS[tx.productId]) continue;
    if (!best || (tx.expiresDate || 0) > (best.tx.expiresDate || 0)) best = { tx, rn, status: t.status };
  }
  if (!best) throw new Error("No Penwise subscription was found for this purchase.");
  const expires = new Date(best.tx.expiresDate || 0);
  if (![1, 3, 4].includes(best.status) || expires.getTime() < Date.now() - 3 * 86400000) return { plan: "free", note: "This subscription has ended." };
  const prod = PRODUCTS[best.tx.productId];
  const err = await setPlan(admin, uid, {
    plan: prod.plan, source: "apple", product_id: best.tx.productId, external_id: "apple:" + best.tx.originalTransactionId,
    expires_at: expires.toISOString(), auto_renew: best.rn.autoRenewStatus === 1, meta: { original_transaction_id: best.tx.originalTransactionId },
  });
  if (err) throw new Error(err);
  return { plan: prod.plan, expires_at: expires.toISOString() };
}

// ── Paystack (website) ──
const paystackPlan = (pid: string) => env("PAYSTACK_PLAN_" + pid.replace(/^penwise_/, "").toUpperCase());
async function paystack(path: string, init: RequestInit = {}) {
  const r = await fetch("https://api.paystack.co" + path, {
    ...init, headers: { Authorization: "Bearer " + env("PAYSTACK_SECRET_KEY"), "content-type": "application/json" },
  });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok || j.status === false) throw new Error(j.message || "Payment service error " + r.status);
  return j.data;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: ud } = await admin.auth.getUser(token);
  const user = ud?.user;
  if (!user) return json({ error: "Please sign in again." }, 401);
  let body: any = {};
  try { body = await req.json(); } catch { /* empty */ }

  try {
    const { data: row } = await admin.from("bd_plans").select("*").eq("user_id", user.id).maybeSingle();
    switch (body.action) {
      case "status": {
        let r = row;
        // Store subscriptions renew outside the app: re-check them when the paid period is over
        if (r && r.expires_at && new Date(r.expires_at).getTime() < Date.now() && r.auto_renew) {
          try {
            if (r.source === "play" && r.meta?.token) await playCheck(admin, user.id, r.product_id, r.meta.token);
            if (r.source === "apple" && r.meta?.original_transaction_id) await appleCheck(admin, user.id, r.meta.original_transaction_id);
          } catch (_) { /* keep the stored row */ }
          r = (await admin.from("bd_plans").select("*").eq("user_id", user.id).maybeSingle()).data;
        }
        const live = r && (!r.expires_at || new Date(r.expires_at).getTime() + 3 * 86400000 > Date.now());
        const plan = live ? r.plan : "free";
        const monthStart = new Date(); monthStart.setUTCDate(1); monthStart.setUTCHours(0, 0, 0, 0);
        const { count } = await admin.from("bd_ai_usage").select("id", { count: "exact", head: true })
          .eq("billed_to", user.id).gte("created_at", monthStart.toISOString());
        const { count: owned } = await admin.from("bd_members").select("org_id", { count: "exact", head: true })
          .eq("user_id", user.id).eq("role", "owner");
        return json({
          plan, source: live ? r.source : null, product_id: live ? r.product_id : null, expires_at: live ? r.expires_at : null,
          auto_renew: live ? r.auto_renew : null, ai_used: count || 0, ai_limit: LIMITS[plan],
          workspaces: owned || 0, workspace_limit: WORKSPACES[plan], limits: LIMITS,
          web_checkout: !!env("PAYSTACK_SECRET_KEY") && !!paystackPlan("penwise_pro_monthly"),
        });
      }
      case "play_verify":
        if (!body.token || !PRODUCTS[body.product_id]) return json({ error: "Bad request" }, 400);
        return json(await playCheck(admin, user.id, body.product_id, String(body.token)));
      case "apple_verify":
        if (!body.transaction_id) return json({ error: "Bad request" }, 400);
        return json(await appleCheck(admin, user.id, String(body.transaction_id)));
      case "web_checkout": {
        const pid = String(body.product_id || "");
        if (!PRODUCTS[pid]) return json({ error: "Bad request" }, 400);
        if (!env("PAYSTACK_SECRET_KEY") || !paystackPlan(pid)) return json({ error: "Paying on the website is not set up yet." }, 503);
        const back = String(body.return_url || "").startsWith("https://") ? body.return_url : "https://abdullahmuhy-pixel.github.io/Pdf-tools/PDFTools.html";
        const d = await paystack("/transaction/initialize", {
          method: "POST",
          body: JSON.stringify({ email: user.email, amount: 100, plan: paystackPlan(pid), callback_url: back,
            metadata: { user_id: user.id, product_id: pid } }),
        });
        return json({ url: d.authorization_url });
      }
      case "web_manage": {
        const code = row?.source === "web" ? row?.meta?.subscription_code : "";
        if (!code) return json({ error: "No website subscription was found." }, 404);
        const d = await paystack(`/subscription/${code}/manage/link`);
        return json({ url: d.link });
      }
      default:
        return json({ error: "Unknown action" }, 400);
    }
  } catch (e) {
    return json({ error: (e as Error).message || "Billing error" }, 502);
  }
});
