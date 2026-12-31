import { useState, type FormEvent } from "react";
import { KeyRound, Loader2, MessageCircle, Share2 } from "lucide-react";
import { toast } from "sonner";

import { PasswordFields } from "@/components/PasswordFields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { LIEN_WHATSAPP } from "@/lib/contact";
import { authErrorMessage, strongPasswordSchema } from "@/lib/password-validation";

export function ActionsCompte() {
  const [ouvert, setOuvert] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const valide = strongPasswordSchema.safeParse(password).success && password === confirmation;

  async function changer(event: FormEvent) {
    event.preventDefault();
    if (!valide || busy) return;
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error(error.code === "same_password" || error.code === "weak_password"
        ? authErrorMessage(error, "reset")
        : "Modification impossible. Déconnectez-vous, reconnectez-vous puis réessayez.");
      return;
    }
    toast.success("Mot de passe modifié");
    setOuvert(false);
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
      <Button variant="outline" className="h-12 w-full" onClick={() => setOuvert(true)}><KeyRound />Changer mon mot de passe</Button>
      <Dialog open={ouvert} onOpenChange={setOuvert}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Changer mon mot de passe</DialogTitle>
            <DialogDescription>Choisissez un nouveau mot de passe.</DialogDescription>
          </DialogHeader>
          <form onSubmit={changer} className="space-y-4">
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
