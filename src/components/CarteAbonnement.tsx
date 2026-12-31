import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Crown, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { ProofStep } from "@/components/UnlockDialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { formatFcfa, usePricing, useProfile } from "@/hooks/useLicenceHub";
import { openRequestFor, useMyPayments } from "@/hooks/usePayments";
import { useSubscriptionClock } from "@/hooks/useSubscriptionClock";
import { hasPaidAccess, subscriptionDate } from "@/lib/subscriptions";
import { WAVE_PAYMENT_URL } from "@/lib/wave-payment";

export function CarteAbonnement({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const { data: profile } = useProfile(userId);
  const { data: pricing } = usePricing();
  const { data: payments } = useMyPayments(userId);
  const now = useSubscriptionClock(profile?.subscription_expires_at);
  const [paying, setPaying] = useState(false);
  const demande = openRequestFor(payments, { kind: "subscription" });
  const actif = hasPaidAccess(profile?.plan, profile?.subscription_expires_at, now);
  const mois = pricing?.subscription_duration_months ?? 1;

  async function payer() {
    if (paying || !pricing) return;
    setPaying(true);
    try {
      if (!demande) {
        const { error } = await supabase.from("payment_requests").insert({
          user_id: userId, kind: "subscription", document_id: null, amount: pricing.subscription_price,
        });
        if (error) throw error;
        await queryClient.invalidateQueries({ queryKey: ["my-payments"] });
      }
      window.location.assign(WAVE_PAYMENT_URL);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible d'ouvrir Wave. Réessayez.");
    } finally {
      setPaying(false);
    }
  }

  return (
    <section className="mt-6 rounded-3xl border-2 border-primary/30 bg-card p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><Crown className="size-5 text-primary" />Mon abonnement</h2>
      {actif ? (
        <p className="mt-2 text-sm font-semibold text-success">
          Actif{profile?.subscription_expires_at ? ` jusqu'au ${subscriptionDate(profile.subscription_expires_at)}` : ""}
        </p>
      ) : demande ? (
        <div className="mt-3"><ProofStep request={demande} onReopen={payer} paying={paying} /></div>
      ) : (
        <>
          <p className="mt-2 text-sm text-muted-foreground">
            Toutes les corrections et tous les résumés pendant {mois} mois. Après le paiement, revenez ici envoyer la capture.
          </p>
          <Button className="mt-4 h-12 w-full" disabled={paying || !pricing} onClick={payer}>
            {paying ? <Loader2 className="animate-spin" /> : null}
            S'abonner{pricing ? ` – ${formatFcfa(pricing.subscription_price)}` : ""}
          </Button>
        </>
      )}
    </section>
  );
}
