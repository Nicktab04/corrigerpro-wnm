import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { GraduationCap, Loader2, Mail, ArrowLeft } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PasswordFields } from "@/components/PasswordFields";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useIsAdmin, useProfile, useSessionUser } from "@/hooks/useLicenceHub";
import { studentDestination } from "@/lib/student-access";
import { authErrorMessage, emailSchema, signupSchema } from "@/lib/password-validation";

const searchSchema = z.object({ mode: z.enum(["signin", "signup"]).optional() });
export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: searchSchema,
  head: () => ({ meta: [
    { title: "Connexion et inscription — CorrigéPro" },
    { name: "description", content: "Connectez-vous, créez votre compte étudiant ou récupérez votre mot de passe sur CorrigéPro." },
    { property: "og:title", content: "Connexion et inscription — CorrigéPro" },
    { property: "og:description", content: "Votre compte étudiant CorrigéPro : inscription simple et connexion sécurisée." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: AuthPage,
});

function AuthPage() {
  const { mode } = Route.useSearch();
  const navigate = useNavigate();
  const { user, loading } = useSessionUser();
  const rolesQuery = useIsAdmin(user?.id);
  const profileQuery = useProfile(user?.id);
  const [tab, setTab] = useState(mode === "signup" ? "signup" : "signin");
  const [recovery, setRecovery] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [website, setWebsite] = useState("");
  const [openedAt] = useState(() => Date.now());
  const signup = tab === "signup" && !recovery;
  const validEmail = emailSchema.safeParse(email).success;
  const validSignup = signupSchema.safeParse({ email, password, confirmation }).success;

  useEffect(() => {
    if (loading || !user) return;
    if (!rolesQuery.isSuccess && !rolesQuery.isError) return;
    if (rolesQuery.data?.isAdmin) {
      void navigate({ to: "/admin", replace: true });
      return;
    }
    if (!profileQuery.isSuccess) return;
    void navigate({ to: studentDestination(profileQuery.data?.status), replace: true });
  }, [loading, user, rolesQuery.isSuccess, rolesQuery.isError, rolesQuery.data, profileQuery.isSuccess, profileQuery.data, navigate]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !validEmail || (signup ? !validSignup : !recovery && !password)) return;
    setBusy(true);
    setError("");
    const action = recovery ? "recovery" : signup ? "signup" : "signin";
    try {
      if (recovery) {
        const result = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (result.error) setError(authErrorMessage(result.error, action));
        else setSent(true);
      } else if (signup) {
        if (website || Date.now() - openedAt < 3000) {
          setError("Vérification anti-robot échouée. Patientez quelques secondes puis réessayez.");
          return;
        }
        const parsed = signupSchema.parse({ email, password, confirmation });
        const result = await supabase.auth.signUp({ email: parsed.email, password: parsed.password });
        if (result.error) setError(authErrorMessage(result.error, action));
        else if (!result.data.session) setError("La connexion automatique a échoué. Réessayez de vous connecter.");
      } else {
        const result = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (result.error) setError(authErrorMessage(result.error, action));
      }
    } catch {
      setError("Connexion au service impossible. Vérifiez votre connexion internet et réessayez.");
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setError("");
    setBusy(true);
    try {
      const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
      if (result.error) setError("La connexion Google a échoué. Réessayez.");
    } catch {
      setError("La connexion Google a échoué. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  function leaveRecovery() {
    setRecovery(false);
    setSent(false);
    setError("");
  }

  return <div className="grid min-h-screen lg:grid-cols-2">
    <div className="hidden flex-col justify-between bg-primary p-10 text-primary-foreground lg:flex">
      <Link to="/" className="flex items-center gap-2"><GraduationCap className="size-6" /><span className="font-display text-lg font-bold">CorrigéPro</span></Link>
      <div><h2 className="font-display text-4xl font-extrabold">Les annales de votre filière, prêtes à réviser.</h2>
        <p className="mt-4 max-w-md opacity-80">SEG, PC, AGRO — Licence 1 à 3. Créez votre compte, complétez vos informations, puis accédez à vos annales.</p></div>
      <p className="text-sm opacity-70">Accès immédiat après inscription</p>
    </div>
    <div className="flex items-center justify-center px-5 py-8 sm:py-14">
      <div className="w-full max-w-sm">
        <Link to="/" className="mb-6 flex items-center gap-2 lg:hidden"><GraduationCap className="size-5 text-primary" /><span className="font-display font-bold">CorrigéPro</span></Link>
        {recovery ? <>
          <Button variant="ghost" className="mb-4 -ml-3" onClick={leaveRecovery} disabled={busy}><ArrowLeft className="mr-2 size-4" />Retour à la connexion</Button>
          <h1 className="font-display text-2xl font-bold">Mot de passe oublié ?</h1>
          <p className="mt-2 text-sm text-muted-foreground">Recevez un lien par email pour choisir un nouveau mot de passe.</p>
        </> : <Tabs value={tab} onValueChange={(value) => { setTab(value); setError(""); setPassword(""); setConfirmation(""); }}>
          <TabsList className="h-12 w-full"><TabsTrigger value="signin" disabled={busy} className="h-10 flex-1">Connexion</TabsTrigger><TabsTrigger value="signup" disabled={busy} className="h-10 flex-1">Inscription</TabsTrigger></TabsList>
        </Tabs>}
        {sent ? <div className="mt-6 space-y-4" role="status">
          <Mail className="size-8 text-primary" />
          <h2 className="text-lg font-semibold">Consultez votre boîte mail</h2>
          <p className="text-sm text-muted-foreground">Si un compte correspond à cette adresse, vous recevrez un lien pour réinitialiser votre mot de passe. Vérifiez aussi les courriers indésirables.</p>
          <Button className="h-12 w-full" onClick={leaveRecovery}>Retour à la connexion</Button>
        </div> : <form className="mt-6 space-y-4" onSubmit={submit}>
          <div className="space-y-2"><Label htmlFor="email">Adresse Gmail</Label>
            <Input id="email" type="email" autoComplete="email" className="h-12 text-base" maxLength={255} required disabled={busy} value={email}
              onChange={(event) => { setEmail(event.target.value); setError(""); }} placeholder="prenom.nom@gmail.com" /></div>
          {signup && <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website}
            onChange={(event) => setWebsite(event.target.value)} className="absolute -left-[9999px] h-px w-px opacity-0" />}
          {!recovery && <PasswordFields password={password} onPasswordChange={(value) => { setPassword(value); setError(""); }}
            confirmation={confirmation} {...(signup ? { onConfirmationChange: setConfirmation } : {})} showRules={signup} disabled={busy} />}
          {!signup && !recovery && <div className="flex justify-end"><Button type="button" variant="link" className="h-10 px-0" disabled={busy}
            onClick={() => { setRecovery(true); setError(""); }}>Mot de passe oublié ?</Button></div>}
          {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
          <Button type="submit" className="h-12 w-full" disabled={busy || !validEmail || (signup ? !validSignup : !recovery && !password)}>
            {busy && <Loader2 className="mr-2 size-4 animate-spin" />}{recovery ? "Envoyer le lien de récupération" : signup ? "Créer mon compte" : "Se connecter"}
          </Button>
          {signup && <p className="text-xs text-muted-foreground">Vous compléterez ensuite vos informations (nom, prénom, WhatsApp, filière).</p>}
          {!recovery && <><div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />ou<span className="h-px flex-1 bg-border" /></div>
            <Button type="button" variant="outline" className="h-12 w-full" disabled={busy} onClick={google}>Continuer avec Google</Button></>}
        </form>}
      </div>
    </div>
  </div>;
}
