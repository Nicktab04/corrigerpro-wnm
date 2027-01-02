import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const notifyPaymentReviewed = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ paymentId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Forbidden");
    const { data: p } = await context.supabase
      .from("payment_requests")
      .select("user_id, status, kind")
      .eq("id", data.paymentId)
      .single();
    if (!p || p.status !== "approved") return { sent: 0 };
    const what = p.kind === "subscription" ? "Votre abonnement est actif." : "Votre document est débloqué.";
    const { sendToUsers } = await import("@/lib/push.server");
    return { sent: await sendToUsers([p.user_id], "Paiement confirmé ✅", what, "/dashboard") };
  });

export const notifyNewDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ documentId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: doc } = await context.supabase
      .from("documents")
      .select("title, major, uploaded_by, kind")
      .eq("id", data.documentId)
      .single();
    if (!doc || doc.uploaded_by !== context.userId) throw new Error("Forbidden");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: students } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("major", doc.major)
      .neq("id", context.userId);
    const ids = (students ?? []).map((s) => s.id);
    const { sendToUsers } = await import("@/lib/push.server");
    return {
      sent: await sendToUsers(ids, `Nouveau document en ${doc.major} 📚`, doc.title, "/dashboard"),
    };
  });

// Un étudiant vient d'envoyer la capture de son paiement.
export const notifyNewPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ paymentId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: p } = await supabaseAdmin.from("payment_requests")
      .select("user_id, status, kind, amount").eq("id", data.paymentId).single();
    if (!p || p.user_id !== context.userId || p.status !== "pending") return { sent: 0 };
    const { data: s } = await supabaseAdmin.from("profiles").select("nom, prenom").eq("id", p.user_id).maybeSingle();
    const quoi = p.kind === "subscription" ? "Abonnement" : "Document";
    const { sendToAdmins } = await import("@/lib/push.server");
    return { sent: await sendToAdmins("Nouveau paiement à confirmer 💰",
      `${s ? `${s.prenom} ${s.nom}` : "Un étudiant"} · ${quoi} · ${p.amount} FCFA`, "/admin?onglet=payments") };
  });

// Un nouvel étudiant vient de s'inscrire.
export const notifyNewStudent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: s } = await supabaseAdmin.from("profiles")
      .select("nom, prenom, major, level, created_at").eq("id", context.userId).maybeSingle();
    // Seulement pour une fiche créée à l'instant.
    if (!s || Date.now() - Date.parse(s.created_at) > 10 * 60_000) return { sent: 0 };
    const { sendToAdmins } = await import("@/lib/push.server");
    return { sent: await sendToAdmins("Nouvel étudiant inscrit 🎓",
      `${s.prenom} ${s.nom} · ${s.major} Licence ${s.level}`, "/admin?onglet=approved") };
  });

const LIBELLES: Record<string, string> = {
  payment_approved: "Paiement confirmé",
  payment_rejected: "Paiement refusé",
  payment_wave_verified: "Transaction Wave vérifiée",
  document_added: "Document ajouté",
  document_deleted: "Document supprimé",
  student_access_changed: "Accès étudiant modifié",
  suspicious_payment: "Paiement signalé",
};

// Prévient les administrateurs de ce que l'utilisateur vient d'inscrire au Journal.
export const notifyJournal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const depuis = new Date(Date.now() - 60_000).toISOString();
    const { data: lignes } = await supabaseAdmin.from("audit_logs").select("action")
      .eq("actor_id", context.userId).gte("created_at", depuis).order("created_at", { ascending: false }).limit(100);
    const actions = (lignes ?? []).map((l) => l.action).filter((a) => a in LIBELLES);
    if (actions.length === 0) return { sent: 0 };
    const resume = [...new Set(actions.map((a) => LIBELLES[a]))].join(", ");
    const { sendToAdmins } = await import("@/lib/push.server");
    return { sent: await sendToAdmins("Journal d'activité 📝", resume, "/admin?onglet=journal") };
  });
