import { createFileRoute } from "@tanstack/react-router";

// Rappel "abonnement bientôt fini". À appeler UNE fois par jour (service de tâches planifiées).
// Seule l'empreinte de la clé secrète est écrite ici : la clé elle-même reste chez toi.
const EMPREINTE_CLE = "e6a2737f0a685feedd32ce514ac6e75fc4af2d9f56caf2883934e9cfadae78c0";
const JOUR = 24 * 60 * 60 * 1000;

export const Route = createFileRoute("/api/rappels")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const cle = new URL(request.url).searchParams.get("cle") ?? "";
        const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(cle));
        const hex = Array.from(new Uint8Array(hash), (o) => o.toString(16).padStart(2, "0")).join("");
        if (hex !== EMPREINTE_CLE) return new Response("Accès refusé", { status: 403 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        // Les abonnements qui finissent dans 2 à 3 jours : chacun n'est rappelé qu'une fois.
        const { data, error } = await supabaseAdmin.from("profiles").select("id")
          .eq("plan", "paid")
          .gte("subscription_expires_at", new Date(Date.now() + 2 * JOUR).toISOString())
          .lt("subscription_expires_at", new Date(Date.now() + 3 * JOUR).toISOString());
        if (error) return new Response("Erreur", { status: 500 });
        const { sendToUsers } = await import("@/lib/push.server");
        const envoyes = await sendToUsers((data ?? []).map((p) => p.id), "Ton abonnement se termine bientôt ⏳",
          "Il reste moins de 3 jours. Pense à le renouveler.", "/profile");
        return Response.json({ etudiants: data?.length ?? 0, envoyes });
      },
    },
  },
});
