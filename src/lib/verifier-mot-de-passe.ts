// Vérifie l'ancien mot de passe en demandant au serveur une connexion à part :
// la session ouverte sur l'appareil n'est pas modifiée.
export async function ancienMotDePasseCorrect(email: string, password: string): Promise<boolean> {
  const url = import.meta.env["VITE_SUPABASE_URL"];
  const apikey = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  const reponse = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (reponse.status === 400) return false;
  if (!reponse.ok) throw new Error("Vérification impossible");
  // On ferme tout de suite cette connexion de vérification.
  const { access_token } = await reponse.json();
  await fetch(`${url}/auth/v1/logout?scope=local`, {
    method: "POST",
    headers: { apikey, Authorization: `Bearer ${access_token}` },
  }).catch(() => {});
  return true;
}
