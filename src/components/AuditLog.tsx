import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const LABELS: Record<string, string> = {
  admin_login: "Connexion admin",
  suspicious_admin_access: "⚠️ Tentative d'accès à l'administration",
  payment_approved: "Paiement confirmé",
  payment_rejected: "Paiement refusé",
  payment_proof_sent: "Capture de paiement envoyée",
  document_added: "Document ajouté",
  document_deleted: "Document supprimé",
  student_access_changed: "Accès étudiant modifié",
  suspicious_admin_device: "Connexion administrateur inhabituelle",
  suspicious_account_sharing: "Connexions simultanées suspectes",
  suspicious_payment: "Paiement signalé",
  payment_wave_verified: "Transaction Wave vérifiée",
};

export function AuditLog() {
  const { data, isLoading } = useQuery({
    queryKey: ["audit-logs"],
    queryFn: async () => {
      const { data, error } = await supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });
  if (isLoading) return <Loader2 className="size-5 animate-spin text-muted-foreground" />;
  if (!data?.length) return <p className="text-sm text-muted-foreground">Aucune activité enregistrée.</p>;
  return <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
    {data.map((l) => {
      const d = (l.details ?? {}) as Record<string, unknown>;
      const info = [d["title"], d["kind"], d["amount"] != null ? `${d["amount"]} FCFA` : null, d["plan"], d["reason"], d["reference"], d["device"], d["devices"] != null ? `${d["devices"]} appareils` : null].filter(Boolean).join(" · ");
      return <li key={l.id} className={`grid gap-1 p-3 text-sm sm:flex sm:justify-between ${l.action.startsWith("suspicious") ? "bg-destructive/5 text-destructive" : ""}`}>
        <span className="min-w-0"><span className="font-medium">{LABELS[l.action] ?? l.action}</span>{info ? <span className="text-muted-foreground"> — {info}</span> : null}</span>
        <span className="shrink-0 text-xs text-muted-foreground">{new Date(l.created_at).toLocaleString("fr-FR")}</span>
      </li>;
    })}
  </ul>;
}

/** Records one admin-area visit per browser session; non-admins are logged as suspicious by the server. */
export function useLogAdminAccess(userId: string | undefined) {
  useEffect(() => {
    if (!userId) return;
    const key = `admin-access-logged:${userId}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    void supabase.rpc("log_admin_login");
  }, [userId]);
}
