import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { CheckCircle2, Clock, X, XCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useMyPayments, type PaymentRequest } from "@/hooks/usePayments";
import type { DocumentRow } from "@/lib/licencehub";
import { useProfile } from "@/hooks/useLicenceHub";
import { useSubscriptionClock } from "@/hooks/useSubscriptionClock";
import { subscriptionDate, subscriptionExpired } from "@/lib/subscriptions";

function message(p: PaymentRequest, title?: string) {
  if (p.status === "approved") {
    return p.kind === "subscription"
      ? "Paiement confirmé : vous êtes passé en mode payant grâce à votre abonnement. Toutes les Corrections et tous les Résumés sont ouverts."
      : `Paiement confirmé : vous pouvez maintenant consulter « ${title ?? "votre document"} ».`;
  }
  return p.kind === "subscription"
    ? "Votre paiement pour l'abonnement a été refusé. Vérifiez votre capture et renvoyez-la."
    : `Votre paiement pour « ${title ?? "ce document"} » a été refusé. Vérifiez votre capture et renvoyez-la.`;
}

export function PaymentNotices({ userId, documents }: { userId: string; documents: Map<string, DocumentRow> }) {
  const queryClient = useQueryClient();
  const { data: payments } = useMyPayments(userId);
  const { data: profile } = useProfile(userId);
  const now = useSubscriptionClock(profile?.subscription_expires_at);
  const expiresAt = profile?.subscription_expires_at;
  const expired = subscriptionExpired(expiresAt, now);
  const showExpiration = expired && profile?.subscription_expiration_seen_at !== expiresAt;
  // Rappel à l'écran pendant les 3 derniers jours de l'abonnement.
  const bientotFini = Boolean(expiresAt && !expired && Date.parse(expiresAt) - now <= 3 * 24 * 60 * 60 * 1000);
  const toasted = useRef(new Set<string>());

  const unseen = (payments ?? []).filter(
    (p) => !p.student_seen && (p.status === "approved" || p.status === "rejected"),
  );
  const pending = (payments ?? []).filter((p) => p.status === "pending");

  useEffect(() => {
    if (!showExpiration || !expiresAt || toasted.current.has(expiresAt)) return;
    toasted.current.add(expiresAt);
    toast.warning("Votre abonnement a expiré. Votre accès est redevenu gratuit. Les documents achetés restent disponibles.");
  }, [showExpiration, expiresAt]);

  async function dismissExpiration() {
    const { error } = await supabase.rpc("mark_subscription_expiration_seen");
    if (error) {
      toast.error("Impossible de fermer la notification");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["profile", userId] });
  }

  useEffect(() => {
    for (const p of unseen) {
      if (toasted.current.has(p.id)) continue;
      toasted.current.add(p.id);
      const text = p.kind === "subscription" && p.status === "approved" && expired
        ? "Votre ancien paiement d’abonnement a été confirmé. Cet abonnement a maintenant expiré."
        : message(p, p.document_id ? documents.get(p.document_id)?.title : undefined);
      if (p.status === "approved") toast.success(text);
      else toast.error(text);
    }
  }, [unseen, documents, expired]);

  useEffect(() => {
    if (unseen.some((p) => p.status === "approved")) {
      void queryClient.invalidateQueries({ queryKey: ["profile"] });
      void queryClient.invalidateQueries({ queryKey: ["my-unlocks"] });
    }
  }, [unseen.length]); // eslint-disable-line react-hooks/exhaustive-deps

  async function dismiss(id: string) {
    await supabase.rpc("mark_payment_seen", { _id: id });
    await queryClient.invalidateQueries({ queryKey: ["my-payments"] });
  }

  if (unseen.length === 0 && pending.length === 0 && !expiresAt) return null;

  return (
    <div className="mt-6 space-y-2">
      {showExpiration ? (
        <div role="status" className="flex items-start gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-4 text-sm">
          <Clock className="mt-0.5 size-5 shrink-0 text-warning" />
          <p className="flex-1">Votre abonnement a expiré. Votre accès est redevenu gratuit. Les documents achetés restent disponibles.</p>
          <Button size="icon" variant="ghost" className="size-7 shrink-0" onClick={dismissExpiration} aria-label="Fermer la notification d’expiration">
            <X className="size-4" />
          </Button>
        </div>
      ) : expiresAt && !expired ? (
        <p className={bientotFini ? "rounded-2xl border border-warning/40 bg-warning/10 p-4 text-sm font-semibold" : "text-sm text-muted-foreground"}>Abonnement actif jusqu’au {subscriptionDate(expiresAt)} (heure d’Abidjan).{bientotFini ? " Il se termine bientôt : pensez à le renouveler." : ""}</p>
      ) : null}
      {unseen.map((p) => {
        const ok = p.status === "approved";
        return (
          <div
            key={p.id}
            className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${ok ? "border-success/40 bg-success/10" : "border-destructive/40 bg-destructive/10"}`}
          >
            {ok ? (
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" />
            ) : (
              <XCircle className="mt-0.5 size-5 shrink-0 text-destructive" />
            )}
            <p className="flex-1">{p.kind === "subscription" && p.status === "approved" && expired ? "Votre ancien paiement d’abonnement a été confirmé. Cet abonnement a maintenant expiré." : message(p, p.document_id ? documents.get(p.document_id)?.title : undefined)}</p>
            <Button size="icon" variant="ghost" className="size-7" onClick={() => dismiss(p.id)} aria-label="Fermer">
              <X className="size-4" />
            </Button>
          </div>
        );
      })}
      {pending.length > 0 ? (
        <div className="flex items-start gap-3 rounded-2xl border border-border bg-muted/40 p-4 text-sm">
          <Clock className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
          <p className="flex-1 text-muted-foreground">
            {pending.length === 1
              ? "1 paiement en attente de confirmation par l'administrateur."
              : `${pending.length} paiements en attente de confirmation par l'administrateur.`}
          </p>
        </div>
      ) : null}
    </div>
  );
}
