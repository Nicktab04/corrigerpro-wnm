// Envoi des notifications (code exécuté uniquement sur le serveur).
const GATEWAY_URL = "https://connector-gateway.lovable.dev/firebase_messaging";
// Adresse du site publié : les notifications ouvrent une page à partir d'ici.
const SITE = "https://corrigerpro-wnm.lovable.app";

export async function sendToUsers(userIds: string[], title: string, body: string, path: string) {
  if (userIds.length === 0) return 0;
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const fcmKey = process.env["FIREBASE_MESSAGING_API_KEY"];
  if (!lovableKey || !fcmKey) throw new Error("Notifications non configurées");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: tokens } = await supabaseAdmin.from("push_tokens").select("token").in("user_id", userIds);
  let sent = 0;
  for (const { token } of tokens ?? []) {
    const res = await fetch(`${GATEWAY_URL}/v1/projects/_/messages:send`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableKey}`,
        "X-Connection-Api-Key": fcmKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: {
          token,
          notification: { title, body },
          data: { path },
          webpush: { fcm_options: { link: `${SITE}${path}` } },
        },
      }),
    });
    if (res.ok) sent++;
    else {
      const text = await res.text();
      console.error(`FCM send failed [${res.status}]: ${text}`);
      if (res.status === 404) await supabaseAdmin.from("push_tokens").delete().eq("token", token);
    }
  }
  return sent;
}

/** Envoie une notification à tous les administrateurs. */
export async function sendToAdmins(title: string, body: string, path: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("user_roles").select("user_id").eq("role", "admin");
  return sendToUsers((data ?? []).map((r) => r.user_id), title, body, path);
}
