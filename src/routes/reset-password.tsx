import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { GraduationCap, Loader2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PasswordFields } from "@/components/PasswordFields";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage, strongPasswordSchema } from "@/lib/password-validation";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Réinitialiser le mot de passe — CorrigéPro" },
    { name: "description", content: "Choisissez un nouveau mot de passe sécurisé pour récupérer votre compte étudiant CorrigéPro." },
    { property: "og:title", content: "Réinitialiser le mot de passe — CorrigéPro" },
    { property: "og:description", content: "Récupérez l’accès à votre compte CorrigéPro avec un nouveau mot de passe." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const [checking, setChecking] = useState(true);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const valid = strongPasswordSchema.safeParse(password).success && password === confirmation;

  useEffect(() => {
    let active = true;
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const recoveryLink = hash.get("type") === "recovery";
    async function check() {
      try {
        const { data, error: userError } = await supabase.auth.getUser();
        const marker = sessionStorage.getItem("corrigepro:password-recovery");
        if (active) setReady(!userError && !!data.user && (recoveryLink || marker === data.user.id));
      } catch {
        if (active) setReady(false);
      } finally {
        if (active) setChecking(false);
      }
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session?.user) {
        sessionStorage.setItem("corrigepro:password-recovery", session.user.id);
        if (active) { setReady(true); setChecking(false); }
      }
    });
    void check();
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || !ready || busy) return;
    setBusy(true);
    setError("");
    try {
      const parsed = strongPasswordSchema.parse(password);
      const { error: updateError } = await supabase.auth.updateUser({ password: parsed });
      if (updateError) { setError(authErrorMessage(updateError, "reset")); return; }
      sessionStorage.removeItem("corrigepro:password-recovery");
      await supabase.auth.signOut();
      setDone(true);
    } catch {
      setError("Modification impossible. Vérifiez votre connexion internet et réessayez.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="flex min-h-screen items-center justify-center px-5 py-8">
    <div className="w-full max-w-sm space-y-6">
      <Link to="/" className="flex items-center gap-2"><GraduationCap className="size-5 text-primary" /><span className="font-display font-bold">CorrigéPro</span></Link>
      <h1 className="font-display text-2xl font-bold">{done ? "Mot de passe modifié" : "Nouveau mot de passe"}</h1>
      {checking ? <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-5 animate-spin" />Vérification du lien…</div>
        : done ? <><CheckCircle2 className="size-8 text-success" /><p className="text-sm text-muted-foreground">Votre nouveau mot de passe est enregistré. Vous pouvez vous reconnecter.</p><Button asChild className="h-12 w-full"><Link to="/auth">Se connecter</Link></Button></>
        : !ready ? <><p role="alert" className="text-sm text-destructive">Ce lien est invalide ou a expiré. Demandez un nouveau lien depuis « Mot de passe oublié ? ».</p><Button asChild className="h-12 w-full"><Link to="/auth">Retour à la connexion</Link></Button></>
        : <form onSubmit={submit} className="space-y-4">
          <PasswordFields password={password} onPasswordChange={(value) => { setPassword(value); setError(""); }} confirmation={confirmation} onConfirmationChange={setConfirmation} showRules disabled={busy} />
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={busy || !valid} className="h-12 w-full">{busy && <Loader2 className="mr-2 size-4 animate-spin" />}Enregistrer le mot de passe</Button>
        </form>}
    </div>
  </main>;
}
