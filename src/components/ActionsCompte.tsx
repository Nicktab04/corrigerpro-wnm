import { useState, type FormEvent } from "react";
import { Eye, EyeOff, KeyRound, Loader2, MessageCircle, Share2 } from "lucide-react";
import { toast } from "sonner";

import { PasswordFields } from "@/components/PasswordFields";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSessionUser } from "@/hooks/useLicenceHub";
import { ancienMotDePasseCorrect } from "@/lib/verifier-mot-de-passe";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { LIEN_WHATSAPP } from "@/lib/contact";
import { authErrorMessage, strongPasswordSchema } from "@/lib/password-validation";

export function ActionsCompte() {
  const [ouvert, setOuvert] = useState(false);
  const { user } = useSessionUser();
  // Les comptes créés avec Google n'ont pas de mot de passe CorrigéPro.
  const aUnMotDePasse = Boolean(user?.app_metadata?.["providers"]?.includes("email"));
  const [ancien, setAncien] = useState("");
  const [voirAncien, setVoirAncien] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const valide = ancien.length > 0 && strongPasswordSchema.safeParse(password).success && password === confirmation;

  async function changer(event: FormEvent) {
    event.preventDefault();
    if (!valide || busy) return;
    setBusy(true);
    try {
      if (!(await ancienMotDePasseCorrect(user?.email ?? "", ancien))) {
        toast.error("Ancien mot de passe incorrect");
        setBusy(false);
        return;
      }
    } catch {
      toast.error("Vérification impossible. Vérifiez votre connexion puis réessayez.");
      setBusy(false);
      return;
    }
    const { error } = await supabase.auth.updateUser({ password, current_password: ancien });
    setBusy(false);
    if (error) {
      toast.error(error.code === "same_password" || error.code === "weak_password"
        ? authErrorMessage(error, "reset")
        : `Modification impossible (${error.code ?? error.message}).`);
      return;
    }
    toast.success("Mot de passe modifié");
    setOuvert(false);
    setAncien("");
    setPassword("");
    setConfirmation("");
  }

  async function partager() {
    const url = window.location.origin;
    try {
      if (navigator.share) {
        await navigator.share({ title: "CorrigéPro", text: "Sujets et corrections d'examens", url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Lien copié");
      }
    } catch { /* partage annulé */ }
  }

  return (
    <div className="mt-8 grid gap-3">
      {LIEN_WHATSAPP ? (
        <Button asChild variant="outline" className="h-12 w-full">
          <a href={LIEN_WHATSAPP} target="_blank" rel="noopener noreferrer"><MessageCircle />Contacter le support sur WhatsApp</a>
        </Button>
      ) : null}
      <Button variant="outline" className="h-12 w-full" onClick={partager}><Share2 />Partager CorrigéPro</Button>
      {aUnMotDePasse ? (
        <Button variant="outline" className="h-12 w-full" onClick={() => setOuvert(true)}><KeyRound />Changer mon mot de passe</Button>
      ) : null}
      <Dialog open={ouvert} onOpenChange={setOuvert}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Changer mon mot de passe</DialogTitle>
            <DialogDescription>Entrez l'ancien, puis choisissez le nouveau.</DialogDescription>
          </DialogHeader>
          <form onSubmit={changer} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="ancien">Ancien mot de passe</Label>
              <div className="relative">
                <Input id="ancien" type={voirAncien ? "text" : "password"} autoComplete="current-password" className="h-12 pr-12 text-base" required disabled={busy} value={ancien} onChange={(event) => setAncien(event.target.value)} />
                <Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1 h-10 w-10"
                  aria-label={voirAncien ? "Masquer l'ancien mot de passe" : "Afficher l'ancien mot de passe"} onClick={() => setVoirAncien(!voirAncien)}>
                  {voirAncien ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </Button>
              </div>
            </div>
            <PasswordFields password={password} onPasswordChange={setPassword} confirmation={confirmation} onConfirmationChange={setConfirmation} showRules disabled={busy} />
            <Button type="submit" className="h-12 w-full" disabled={busy || !valide}>
              {busy ? <Loader2 className="animate-spin" /> : null}Enregistrer
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
