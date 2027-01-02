import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Banknote, Check, ChevronDown, CircleCheck, History, Loader2, ShieldOff, ShieldCheck, Tag, UserX, Users } from "lucide-react";
import { toast } from "sonner";

import { BoutonRetour } from "@/components/BoutonRetour";
import { notifyJournal } from "@/lib/push.functions";
import { AppShell } from "@/components/AppShell";
import { DeleteAccountDialog } from "@/components/DeleteAccountDialog";
import { UploadDocumentDialog } from "@/components/UploadDocumentDialog";
import { AuditLog, useLogAdminAccess } from "@/components/AuditLog";
import { PricingSettings } from "@/components/PricingSettings";
import { PaymentRequestsAdmin, usePaymentRequestsAdmin } from "@/components/PaymentRequestsAdmin";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useIsAdmin, useSessionUser } from "@/hooks/useLicenceHub";
import { levelLabel, majorStyle, type AccessStatus, type Profile } from "@/lib/licencehub";
import { hasPaidAccess, subscriptionDate, subscriptionExpired } from "@/lib/subscriptions";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Administration — CorrigéPro" },
      {
        name: "description",
        content: "Gérez les étudiants, les droits de dépôt et les annales.",
      },
      { property: "og:title", content: "Administration — CorrigéPro" },
      {
        property: "og:description",
        content: "Gérez les étudiants, les droits de dépôt et les annales.",
      },
    ],
  }),
  // ?onglet=payments : permet à une notification d'ouvrir directement la bonne rubrique.
  validateSearch: (search: Record<string, unknown>): { onglet?: string } =>
    typeof search["onglet"] === "string" ? { onglet: search["onglet"] } : {},
  component: AdminPage,
});

function AdminPage() {
  const navigate = useNavigate();
  const { onglet } = Route.useSearch();
  const queryClient = useQueryClient();
  const { user } = useSessionUser();
  const { data: roles, isLoading: rolesLoading } = useIsAdmin(user?.id);
  const isAdmin = roles?.isAdmin ?? false;
  useLogAdminAccess(rolesLoading ? undefined : user?.id);

  useEffect(() => {
    if (!rolesLoading && user && !isAdmin) navigate({ to: "/dashboard", replace: true });
  }, [rolesLoading, isAdmin, user, navigate]);

  const { data: profiles, isLoading } = useQuery({
    queryKey: ["admin-profiles"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Profile[];
    },
  });

  const { data: uploaders } = useQuery({
    queryKey: ["admin-uploaders"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.from("user_roles").select("user_id, role");
      if (error) throw error;
      return new Set((data ?? []).filter((r) => r.role === "uploader").map((r) => r.user_id));
    },
  });

  // Les administrateurs ne sont jamais concernés par les actions "pour tous".
  const { data: admins } = useQuery({
    queryKey: ["admin-admins"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.from("user_roles").select("user_id, role");
      if (error) throw error;
      return new Set((data ?? []).filter((r) => r.role === "admin").map((r) => r.user_id));
    },
  });

  async function setStatusPourTous(liste: Profile[], status: AccessStatus) {
    const ids = liste.filter((p) => p.id !== user?.id && !admins?.has(p.id)).map((p) => p.id);
    if (!admins || ids.length === 0) return;
    const { error } = await supabase.from("profiles").update({ status }).in("id", ids);
    if (error) {
      toast.error(error.message);
      return;
    }
    notifyJournal().catch((e) => console.error(e));
    await queryClient.invalidateQueries({ queryKey: ["admin-profiles"] });
    toast.success(status === "approved" ? `Accès accordé à ${ids.length} compte(s)` : `Accès révoqué pour ${ids.length} compte(s)`);
  }

  async function setStatus(id: string, status: AccessStatus) {
    const { error } = await supabase.from("profiles").update({ status }).eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    notifyJournal().catch((e) => console.error(e));
    await queryClient.invalidateQueries({ queryKey: ["admin-profiles"] });
    toast.success(status === "approved" ? "Accès accordé" : "Accès révoqué");
  }

  async function setPlan(id: string, plan: "free" | "paid") {
    const { error } = await supabase.rpc("set_student_plan", { _id: id, _paid: plan === "paid" });
    if (error) {
      toast.error(error.message);
      return;
    }
    notifyJournal().catch((e) => console.error(e));
    await queryClient.invalidateQueries({ queryKey: ["admin-profiles"] });
    toast.success(plan === "paid" ? "Statut payant activé" : "Statut gratuit");
  }

  async function toggleUploader(id: string, enabled: boolean) {
    const { error } = enabled
      ? await supabase.from("user_roles").insert({ user_id: id, role: "uploader" })
      : await supabase.from("user_roles").delete().eq("user_id", id).eq("role", "uploader");
    if (error) {
      toast.error(error.message);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["admin-uploaders"] });
    toast.success(enabled ? "Droit de dépôt accordé" : "Droit de dépôt retiré");
  }

  const { data: payments } = usePaymentRequestsAdmin(isAdmin);
  const approved = (profiles ?? []).filter((p) => p.status !== "rejected");
  const rejected = (profiles ?? []).filter((p) => p.status === "rejected");

  if (rolesLoading || !isAdmin) {
    return (
      <div className="grid min-h-screen place-items-center bg-background">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <AppShell isAdmin subtitle="Administration">
      <BoutonRetour texte="Retour à mon compte" onClick={() => void navigate({ to: "/profile" })} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">Administration</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Gérez les étudiants, accordez le droit de dépôt et publiez de nouvelles annales.
          </p>
        </div>
        {user ? <UploadDocumentDialog userId={user.id} /> : null}
      </div>

      {isLoading ? (
        <Loader2 className="mt-10 size-5 animate-spin text-muted-foreground" />
      ) : (
        <Tabs value={onglet ?? "approved"} onValueChange={(v) => void navigate({ to: "/admin", search: { onglet: v }, replace: true })} className="mt-8">
          {/* Les rubriques en grandes cases : pour en ajouter une, ajoute une ligne. */}
          <TabsList className="grid h-auto w-full grid-cols-2 gap-3 bg-transparent p-0 sm:grid-cols-3">
            {[
              { value: "approved", nom: "Étudiants", Icone: Users, total: approved.length },
              { value: "payments", nom: "À vérifier", Icone: Banknote, total: (payments ?? []).filter((p) => p.status === "pending").length },
              { value: "payments-done", nom: "Paiements traités", Icone: CircleCheck },
              { value: "rejected", nom: "Accès révoqués", Icone: UserX, total: rejected.length },
              { value: "pricing", nom: "Tarifs", Icone: Tag },
              { value: "journal", nom: "Journal", Icone: History },
            ].map(({ value, nom, Icone, total }) => (
              <TabsTrigger key={value} value={value}
                className="min-h-24 flex-col gap-1.5 whitespace-normal rounded-2xl border border-border bg-card p-3 text-sm font-semibold text-foreground shadow-sm active:scale-95 data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                <Icone className="size-6" />
                <span>{nom}{total !== undefined ? ` (${total})` : ""}</span>
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="pricing" className="mt-6">
            <PricingSettings />
          </TabsContent>
          <TabsContent value="payments" className="mt-6 space-y-3">
            <PaymentRequestsAdmin statusFilter="pending" />
          </TabsContent>
          <TabsContent value="payments-done" className="mt-6 space-y-3">
            <PaymentRequestsAdmin statusFilter="done" />
          </TabsContent>

          <TabsContent value="journal" className="mt-6">
            <AuditLog />
          </TabsContent>

          <TabsContent value="approved" className="mt-6 space-y-3">
            {approved.length === 0 ? (
              <EmptyRow text="Aucun étudiant pour le moment." />
            ) : (
              <>
              <ActionPourTous
                bouton="Révoquer l'accès à tous"
                question={`Révoquer l'accès à tous les étudiants (${approved.length}) ?`}
                detail="Ils ne pourront plus voir les documents tant que vous n'aurez pas redonné l'accès. Les comptes et les achats sont conservés."
                destructif
                onConfirm={() => void setStatusPourTous(approved, "rejected")}
              />
              {approved.map((p) => (
                <StudentRow key={p.id} profile={p}>
                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Switch
                      checked={uploaders?.has(p.id) ?? false}
                      onCheckedChange={(v) => toggleUploader(p.id, v)}
                    />
                    {uploaders?.has(p.id) ? (
                      <span className="flex items-center gap-1 text-foreground">
                        <ShieldCheck className="size-3.5 text-success" /> Peut déposer
                      </span>
                    ) : (
                      <span className="flex items-center gap-1">
                        <ShieldOff className="size-3.5" /> Dépôt désactivé
                      </span>
                    )}
                  </label>
                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Switch
                      checked={hasPaidAccess(p.plan, p.subscription_expires_at)}
                      onCheckedChange={(v) => setPlan(p.id, v ? "paid" : "free")}
                    />
                    <span className={hasPaidAccess(p.plan, p.subscription_expires_at) ? "text-foreground" : ""}>
                      {hasPaidAccess(p.plan, p.subscription_expires_at) ? "Payant" : "Gratuit"}
                    </span>
                  </label>
                  {p.subscription_expires_at ? <span className="text-xs text-muted-foreground">{subscriptionExpired(p.subscription_expires_at) ? "Expiré le " : "Expire le "}{subscriptionDate(p.subscription_expires_at)}</span> : null}
                  <Button size="sm" variant="ghost" onClick={() => setStatus(p.id, "rejected")}>
                    Révoquer l'accès
                  </Button>
                </StudentRow>
              ))}
              </>
            )}
          </TabsContent>

          <TabsContent value="rejected" className="mt-6 space-y-3">
            {rejected.length === 0 ? (
              <EmptyRow text="Aucun accès révoqué." />
            ) : (
              <>
              <ActionPourTous
                bouton="Redonner l'accès à tous"
                question={`Redonner l'accès à tous (${rejected.length}) ?`}
                detail="Tous les comptes de cette liste pourront de nouveau voir les documents."
                onConfirm={() => void setStatusPourTous(rejected, "approved")}
              />
              {rejected.map((p) => (
                <StudentRow key={p.id} profile={p}>
                  <Button size="sm" onClick={() => setStatus(p.id, "approved")}>
                    <Check className="mr-1.5 size-4" /> Accorder l'accès
                  </Button>
                </StudentRow>
              ))}
              </>
            )}
          </TabsContent>
        </Tabs>
      )}
    </AppShell>
  );
}

function EmptyRow({ text }: { text: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
      {text}
    </div>
  );
}

// Une ligne par étudiant : le nom et "Supprimer". On touche le nom pour voir le reste.
function StudentRow({ profile, children }: { profile: Profile; children: React.ReactNode }) {
  const [ouvert, setOuvert] = useState(false);
  const style = majorStyle(profile.major);
  const nom = `${profile.prenom} ${profile.nom}`;
  return (
    <div className="rounded-2xl border border-border bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={() => setOuvert(!ouvert)} aria-expanded={ouvert}
          className="flex min-h-11 min-w-40 flex-1 cursor-pointer items-center gap-2 text-left font-semibold">
          <ChevronDown className={`size-5 shrink-0 text-primary transition-transform ${ouvert ? "rotate-180" : ""}`} />
          {nom}
        </button>
        <DeleteAccountDialog targetId={profile.id} name={nom} />
      </div>
      {ouvert ? (
        <div className="mt-3 space-y-3 border-t border-border pt-3">
          <div>
            <p className="break-all text-sm text-muted-foreground">{profile.gmail}</p>
            <p className="text-sm text-muted-foreground">WhatsApp : {profile.whatsapp}</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge className={`${style.bg} text-white`}>{profile.major}</Badge>
            <Badge variant="secondary">{levelLabel(profile.level)}</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-3">{children}</div>
        </div>
      ) : null}
    </div>
  );
}

// Bouton qui agit sur toute la liste, avec une confirmation avant.
function ActionPourTous({ bouton, question, detail, destructif = false, onConfirm }: {
  bouton: string; question: string; detail: string; destructif?: boolean; onConfirm: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant={destructif ? "destructive" : "default"} className="w-full sm:w-auto">{bouton}</Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="max-w-[calc(100%-2rem)] sm:max-w-lg">
        <AlertDialogHeader>
          <AlertDialogTitle>{question}</AlertDialogTitle>
          <AlertDialogDescription>{detail}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Annuler</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Confirmer</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
