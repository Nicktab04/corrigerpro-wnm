import { useState } from "react";
import { Check, Circle, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { passwordRules, passwordStrength } from "@/lib/password-validation";

export function PasswordFields({ password, onPasswordChange, confirmation = "", onConfirmationChange, showRules = false, disabled = false }: {
  password: string;
  onPasswordChange: (value: string) => void;
  confirmation?: string;
  onConfirmationChange?: (value: string) => void;
  showRules?: boolean;
  disabled?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const strength = passwordStrength(password);
  const mismatch = confirmation.length > 0 && password !== confirmation;
  const invalid = showRules && password.length > 0 && passwordRules.some((rule) => !rule.test(password));
  const tone = strength === "fort" ? "bg-success" : strength === "moyen" ? "bg-warning" : "bg-destructive";
  return <>
    <div className="space-y-2">
      <Label htmlFor="password">{onConfirmationChange ? "Nouveau mot de passe" : "Mot de passe"}</Label>
      <div className="relative">
        <Input id="password" type={visible ? "text" : "password"} autoComplete={showRules ? "new-password" : "current-password"}
          className="h-12 pr-12 text-base" maxLength={128} required disabled={disabled} value={password}
          onChange={(event) => onPasswordChange(event.target.value)} aria-invalid={invalid}
          aria-describedby={showRules ? "password-rules password-strength" : undefined} />
        <Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1 h-10 w-10"
          aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"} onClick={() => setVisible(!visible)}>
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </Button>
      </div>
      {showRules && <>
        <div id="password-strength" className="space-y-2" aria-live="polite">
          <div className="flex gap-1.5" aria-hidden="true">{[0, 1, 2].map((segment) => <span key={segment}
            className={`h-1.5 flex-1 rounded-sm ${password && segment < (strength === "fort" ? 3 : strength === "moyen" ? 2 : 1) ? tone : "bg-muted"}`} />)}</div>
          <p className="text-xs text-muted-foreground">{password ? `Force du mot de passe : ${strength}` : "Choisissez un mot de passe sécurisé."}</p>
        </div>
        <ul id="password-rules" className="space-y-1.5 text-xs">
          {passwordRules.map((rule) => {
            const valid = rule.test(password);
            return <li key={rule.id} className={`flex items-start gap-2 ${valid ? "text-success" : password ? "text-destructive" : "text-muted-foreground"}`}>
              {valid ? <Check className="mt-0.5 size-3.5 shrink-0" /> : <Circle className="mt-0.5 size-3.5 shrink-0" />}
              {rule.label}
            </li>;
          })}
        </ul>
      </>}
    </div>
    {showRules && <div className="space-y-2">
      <Label htmlFor="confirmation">Confirmer le mot de passe</Label>
      <div className="relative">
        <Input id="confirmation" type={confirmVisible ? "text" : "password"} autoComplete="new-password"
          className="h-12 pr-12 text-base" maxLength={128} required disabled={disabled} value={confirmation}
          onChange={(event) => onConfirmationChange?.(event.target.value)} aria-invalid={mismatch}
          aria-describedby={mismatch ? "confirmation-error" : undefined} />
        <Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1 h-10 w-10"
          aria-label={confirmVisible ? "Masquer la confirmation" : "Afficher la confirmation"} onClick={() => setConfirmVisible(!confirmVisible)}>
          {confirmVisible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </Button>
      </div>
      {mismatch && <p id="confirmation-error" role="alert" className="text-sm text-destructive">Les deux mots de passe ne correspondent pas.</p>}
    </div>}
  </>;
}