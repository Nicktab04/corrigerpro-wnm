import { useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ShieldCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export function AdminMfaGate({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(true);
  const [verified, setVerified] = useState(false);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void (async () => {
      const [{ data: factors, error: factorsError }, { data: level, error: levelError }] = await Promise.all([supabase.auth.mfa.listFactors(), supabase.auth.mfa.getAuthenticatorAssuranceLevel()]);
      if (!active) return;
      if (factorsError || levelError) { setError("Impossible de vérifier la double authentification. Actualisez la page."); setLoading(false); return; }
      const factor = factors.totp.find((item) => item.status === "verified");
      setFactorId(factor?.id ?? null);
      setVerified(level.currentLevel === "aal2");
      setLoading(false);
    })();
    return () => { active = false; };
  }, []);
  async function enroll() {
    setBusy(true); setError("");
    const { data, error: enrollError } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `CorrigéPro ${Date.now()}` });
    setBusy(false);
    if (enrollError) { setError("Impossible d’activer la double authentification. Réessayez."); return; }
    setFactorId(data.id); setQr(data.totp.qr_code);
  }
  async function verify() {
    if (!factorId) return;
    setBusy(true); setError("");
    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    setBusy(false);
    if (verifyError) { setError("Code incorrect ou expiré. Saisissez le code actuel de votre application."); return; }
    setVerified(true); setQr(null); setCode("");
    await queryClient.invalidateQueries();
  }
  async function cancelEnrollment() {
    if (!factorId || !qr) return;
    setBusy(true);
    const { error: cancelError } = await supabase.auth.mfa.unenroll({ factorId });
    setBusy(false);
    if (cancelError) { setError("Impossible d’annuler. Actualisez la page pour réessayer."); return; }
    setFactorId(null); setQr(null); setCode(""); setError("");
  }
  if (loading) return <Loader2 className="size-5 animate-spin" />;
  const locked = Boolean(factorId) && !verified && !qr;
  if (error && !factorId && !qr) return <p role="alert" className="text-destructive">{error}</p>;
  return <>
    <section className="mb-8 border-b border-border pb-6">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><ShieldCheck className="size-5 text-primary" />Sécurité administrateur</h2>
      {verified ? <p className="mt-2 text-sm text-success">Double authentification active pour cette session.</p> : <>
        <p className="my-3 text-sm text-muted-foreground">{locked ? "Saisissez votre code de sécurité pour accéder à l’administration." : "Protégez votre compte avec un code supplémentaire généré par une application d’authentification."}</p>
        {!factorId && <Button variant="outline" disabled={busy} onClick={enroll}>Activer la double authentification</Button>}
        {qr && <div className="space-y-3"><p className="text-sm">Scannez ce code avec Google Authenticator, Microsoft Authenticator ou une application équivalente, puis saisissez le code à six chiffres. Gardez l’accès à votre compte administrateur de secours.</p><img src={qr} alt="Code de configuration de la double authentification" className="size-48 max-w-full" /><Button variant="outline" disabled={busy} onClick={cancelEnrollment}>Annuler l’activation</Button></div>}
        {factorId && <form className="mt-4 max-w-sm space-y-3" onSubmit={(event) => { event.preventDefault(); void verify(); }}><Label htmlFor="admin-security-code">Code de sécurité</Label><Input id="admin-security-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} /><Button disabled={busy || code.length !== 6} type="submit">{busy ? "Vérification…" : qr ? "Terminer l’activation" : "Vérifier le code"}</Button></form>}
      </>}
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    </section>
    {!locked && !qr ? children : null}
  </>;
}