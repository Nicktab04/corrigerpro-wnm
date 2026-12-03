import { z } from "zod";

export const passwordRules = [
  { id: "length", label: "Au moins 8 caractères", test: (value: string) => value.length >= 8 },
  { id: "uppercase", label: "Au moins 1 majuscule", test: (value: string) => /\p{Lu}/u.test(value) },
  { id: "digit", label: "Au moins 1 chiffre", test: (value: string) => /[0-9]/.test(value) },
  { id: "special", label: "Au moins 1 caractère spécial (ex. !, @, #)", test: (value: string) => /[^\p{L}\p{N}\s]/u.test(value) },
] as const;

export function passwordStrength(value: string) {
  const score = passwordRules.filter((rule) => rule.test(value)).length;
  return score === 4 ? "fort" : score >= 2 ? "moyen" : "faible";
}

export const strongPasswordSchema = z.string().max(128, "Le mot de passe doit contenir au maximum 128 caractères.")
  .superRefine((value, context) => {
    for (const rule of passwordRules) {
      if (!rule.test(value)) context.addIssue({ code: z.ZodIssueCode.custom, message: rule.label });
    }
  });

export const emailSchema = z.string().trim().email("Saisissez une adresse email valide.").max(255);
export const signupSchema = z.object({
  email: emailSchema,
  password: strongPasswordSchema,
  confirmation: z.string(),
}).refine((data) => data.password === data.confirmation, {
  path: ["confirmation"], message: "Les deux mots de passe ne correspondent pas.",
});

export function authErrorMessage(error: { code?: string | undefined; message: string }, action: "signin" | "signup" | "recovery" | "reset") {
  if (error.code === "invalid_credentials") return "Adresse email ou mot de passe incorrect. Vérifiez vos informations.";
  if (error.code === "user_already_exists") return "Un compte existe déjà avec cette adresse. Connectez-vous ou utilisez « Mot de passe oublié ? ».";
  if (error.code === "same_password") return "Choisissez un mot de passe différent de l’ancien.";
  if (error.code === "weak_password") return "Ce mot de passe est trop faible. Respectez les règles indiquées et évitez un mot de passe courant.";
  if (error.code?.includes("rate_limit") || error.code === "over_email_send_rate_limit") return "Trop de tentatives. Patientez quelques minutes avant de réessayer.";
  if (error.code === "email_not_confirmed") return "Votre adresse email n’est pas encore confirmée.";
  return action === "signin" ? "Connexion impossible. Vérifiez votre adresse email et votre mot de passe, puis réessayez."
    : action === "recovery" ? "Impossible d’envoyer le lien pour le moment. Réessayez dans quelques minutes."
    : action === "reset" ? "Impossible de modifier le mot de passe. Demandez un nouveau lien et réessayez."
    : "Impossible de créer le compte pour le moment. Réessayez.";
}