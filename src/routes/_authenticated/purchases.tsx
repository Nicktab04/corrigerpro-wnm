import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Eye, Loader2, ShoppingBag } from "lucide-react";

import { BoutonRetour } from "@/components/BoutonRetour";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useIsAdmin, useSessionUser } from "@/hooks/useLicenceHub";
import { PAYMENT_STATUS_LABELS, useMyPayments, useMyUnlocks } from "@/hooks/usePayments";
import { kindLabel, type DocumentRow } from "@/lib/licencehub";

export const Route = createFileRoute("/_authenticated/purchases")({
  head: () => ({ meta: [
    { title: "Mes achats — CorrigéPro" },
    { name: "description", content: "Suivez vos documents débloqués et vos paiements en attente sur CorrigéPro." },
    { property: "og:title", content: "Mes achats — CorrigéPro" },
    { property: "og:description", content: "Suivez vos documents débloqués et vos paiements en attente sur CorrigéPro." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: PurchasesPage,
});

type Item = { doc: DocumentRow; status: "unlocked" | "awaiting_proof" | "pending" | "rejected"; date: string };

function PurchasesPage() {
  const navigate = useNavigate();
  const { user } = useSessionUser();
  const { data: roles } = useIsAdmin(user?.id);
  const { data: payments, isLoading: pLoading } = useMyPayments(user?.id);
  const { data: unlocked, isLoading: uLoading } = useMyUnlocks(user?.id);
  const ids = Array.from(new Set([...(payments ?? []).filter((p) => p.document_id).map((p) => p.document_id!), ...(unlocked ?? [])]));
  const { data: docs, isLoading: dLoading } = useQuery({
    queryKey: ["purchase-docs", ids.join(",")],
    enabled: ids.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("documents").select("*").in("id", ids);
      if (error) throw error;
      return (data ?? []) as DocumentRow[];
    },
  });

  const items: Item[] = [];
  for (const doc of docs ?? []) {
    const reqs = (payments ?? []).filter((p) => p.document_id === doc.id);
    const latest = reqs[0];
    if (unlocked?.has(doc.id)) {
      items.push({ doc, status: "unlocked", date: reqs.find((r) => r.status === "approved")?.updated_at ?? latest?.updated_at ?? doc.created_at });
    } else if (latest) {
      items.push({ doc, status: latest.status === "approved" ? "pending" : latest.status, date: latest.updated_at });
    }
  }
  items.sort((a, b) => b.date.localeCompare(a.date));
  const loading = pLoading || uLoading || (ids.length > 0 && dLoading);

  return (
    <AppShell isAdmin={roles?.isAdmin ?? false} subtitle="Mes achats">
      <div className="mx-auto max-w-2xl">
        <BoutonRetour texte="Retour à mon compte" onClick={() => void navigate({ to: "/profile" })} />
        <h1 className="text-3xl font-extrabold">Mes achats</h1>
        <p className="mt-2 text-sm text-muted-foreground">Les documents que vous avez débloqués ou dont le paiement est en cours.</p>
        {loading ? <Loader2 className="mt-8 size-5 animate-spin" /> : items.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-dashed border-border p-10 text-center">
            <ShoppingBag className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-3 font-semibold">Aucun achat pour le moment</p>
            <Button asChild className="mt-4"><Link to="/dashboard">Voir les annales</Link></Button>
          </div>
        ) : (
          <ul className="mt-8 grid gap-3">
            {items.map(({ doc, status }) => (
              <li key={doc.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
                <div className="min-w-0">
                  <p className="font-semibold break-words">{doc.title}</p>
                  <p className="text-xs text-muted-foreground">{kindLabel(doc.kind)} · {doc.subject} · {doc.year}</p>
                  <Badge className="mt-2" variant={status === "unlocked" ? "default" : status === "rejected" ? "destructive" : "secondary"}>
                    {status === "unlocked" ? "Débloqué" : PAYMENT_STATUS_LABELS[status]}
                  </Badge>
                </div>
                {status === "unlocked" ? (
                  <Button asChild size="sm"><Link to="/dashboard" search={{ doc: doc.id }}><Eye /> Consulter</Link></Button>
                ) : status === "awaiting_proof" || status === "rejected" ? (
                  <Button asChild size="sm" variant="outline"><Link to="/dashboard">Reprendre</Link></Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
