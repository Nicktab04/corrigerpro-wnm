import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Banknote, Check, CircleCheck, History, Loader2, ShieldOff, ShieldCheck, Tag, UserX, Users } from "lucide-react";
import { toast } from "sonner";

import { BoutonRetour } from "@/components/BoutonRetour";
import { AppShell } from "@/components/AppShell";
import { DeleteAccountDialog } from "@/components/DeleteAccountDialog";
import { UploadDocumentDialog } from "@/components/UploadDocumentDialog";
import { AuditLog, useLogAdminAccess } from "@/components/AuditLog";
import { PricingSettings } from "@/components/PricingSettings";
import { PaymentRequestsAdmin, usePaymentRequestsAdmin } from "@/components/PaymentRequestsAdmin";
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
  component: AdminPage,
});

function AdminPage() {
  const navigate = useNavigate();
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

  async function setStatus(id: string, status: AccessStatus) {
    const { error } = await supabase.from("profiles").update({ status }).eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["admin-profiles"] });
    toast.success(status === "approved" ? "Accès accordé" : "Accès révoqué");
  }

  async function setPlan(id: string, plan: "free" | "paid") {
    const { error } = await supabase.rpc("set_student_plan", { _id: id, _paid: plan === "paid" });
    if (error) {
      toast.error(error.message);
      return;
    }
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
        <Tabs defaultValue="approved" className="mt-8">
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
              approved.map((p) => (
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
                  <DeleteAccountDialog targetId={p.id} name={`${p.prenom} ${p.nom}`} />
                </StudentRow>
              ))
            )}
          </TabsContent>

          <TabsContent value="rejected" className="mt-6 space-y-3">
            {rejected.length === 0 ? (
              <EmptyRow text="Aucun accès révoqué." />
            ) : (
              rejected.map((p) => (
                <StudentRow key={p.id} profile={p}>
                  <Button size="sm" onClick={() => setStatus(p.id, "approved")}>
                    <Check className="mr-1.5 size-4" /> Accorder l'accès
                  </Button>
                  <DeleteAccountDialog targetId={p.id} name={`${p.prenom} ${p.nom}`} />
                </StudentRow>
              ))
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

function StudentRow({ profile, children }: { profile: Profile; children: React.ReactNode }) {
  const style = majorStyle(profile.major);
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4">
      <div className="min-w-52">
        <p className="font-semibold">
          {profile.prenom} {profile.nom}
        </p>
        <p className="text-sm text-muted-foreground">{profile.gmail}</p>
        <p className="text-sm text-muted-foreground">WhatsApp : {profile.whatsapp}</p>
      </div>
      <div className="flex items-center gap-2">
        <Badge className={`${style.bg} text-white`}>{profile.major}</Badge>
        <Badge variant="secondary">{levelLabel(profile.level)}</Badge>
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
