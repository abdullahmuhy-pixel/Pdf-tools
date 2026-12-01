// Penwise Books: delete the signed-in user's Books account and data.
// - Workspaces the user owns are deleted with everything in them (for all their members).
// - Workspaces the user was invited to are left (the membership is removed).
// - The login itself is deleted too, unless the same login is used by Ace (public.profiles),
//   in which case only the Books data is removed so the Ace account keeps working.
// POST {"preview": true}  -> what would be deleted
// POST {"confirm": "DELETE"} -> delete
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  const user = userData?.user;
  if (userErr || !user) return json({ error: "Please sign in again." }, 401);

  let body: any = {};
  try { body = await req.json(); } catch { /* empty body */ }

  const { data: memberships, error: mErr } = await admin.from("bd_members").select("org_id, role").eq("user_id", user.id);
  if (mErr) return json({ error: "Could not read your workspaces." }, 500);
  const ownedIds = (memberships || []).filter((m: any) => m.role === "owner").map((m: any) => m.org_id);
  const joinedIds = (memberships || []).filter((m: any) => m.role !== "owner").map((m: any) => m.org_id);

  const names = async (ids: string[]) => {
    if (!ids.length) return [];
    const { data } = await admin.from("bd_orgs").select("id, name").in("id", ids);
    return (data || []).map((o: any) => o.name);
  };
  let sharedOwned: string[] = [];
  if (ownedIds.length) {
    const { data: others } = await admin.from("bd_members").select("org_id").in("org_id", ownedIds).neq("user_id", user.id);
    const sharedIds = [...new Set((others || []).map((o: any) => o.org_id))];
    sharedOwned = await names(sharedIds as string[]);
  }
  const { data: aceProfile } = await admin.from("profiles").select("id").eq("id", user.id).maybeSingle();
  const keepLogin = !!aceProfile;

  if (body?.preview) {
    return json({
      owned: await names(ownedIds), shared_owned: sharedOwned, joined: await names(joinedIds),
      login_deleted: !keepLogin,
      subscription: (await admin.from("bd_plans").select("plan, source, auto_renew, expires_at").eq("user_id", user.id).maybeSingle()).data || null,
    });
  }
  if (body?.confirm !== "DELETE") return json({ error: "Confirmation missing." }, 400);

  // 1. Workspaces the user owns: delete (records, members, invites and AI usage cascade)
  if (ownedIds.length) {
    const { error } = await admin.from("bd_orgs").delete().in("id", ownedIds);
    if (error) return json({ error: "Could not delete your workspaces." }, 500);
  }
  // 2. Leave the other workspaces and remove the user's name from what remains there
  await admin.from("bd_members").delete().eq("user_id", user.id);
  await admin.from("bd_records").update({ updated_by: null }).eq("updated_by", user.id);
  await admin.from("bd_ai_usage").delete().is("org_id", null).eq("user_id", user.id);
  await admin.from("bd_plans").delete().eq("user_id", user.id);
  await admin.from("bd_ai_usage").update({ user_id: null }).eq("user_id", user.id);
  await admin.from("bd_ai_usage").update({ billed_to: null }).eq("billed_to", user.id);
  if (user.email) await admin.from("bd_invites").delete().eq("email", user.email.toLowerCase());
  await admin.from("bd_invites").update({ invited_by: null }).eq("invited_by", user.id);
  // 3. The login itself (only when it is not also an Ace account)
  if (!keepLogin) {
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) return json({ error: "Your data was deleted, but the login could not be removed. Please contact support." }, 500);
  }
  return json({ deleted: true, workspaces_deleted: ownedIds.length, workspaces_left: joinedIds.length, login_deleted: !keepLogin });
});
