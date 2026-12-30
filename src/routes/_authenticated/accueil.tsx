import { createFileRoute } from "@tanstack/react-router";
import { Newspaper } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useIsAdmin, useSessionUser } from "@/hooks/useLicenceHub";

export const Route = createFileRoute("/_authenticated/accueil")({
  head: () => ({ meta: [{ title: "Publications — CorrigéPro" }] }),
  component: HomePage,
});

function HomePage() {
  const { user } = useSessionUser();
  const { data: roles } = useIsAdmin(user?.id);
  return (
    <AppShell isAdmin={roles?.isAdmin ?? false} subtitle="Publications">
      <h1 className="text-3xl font-extrabold">Publications</h1>
      <div className="mt-8 rounded-3xl border border-dashed border-border p-12 text-center">
        <Newspaper className="mx-auto size-8 text-muted-foreground" />
        <p className="mt-3 font-semibold">Bientôt disponible</p>
        <p className="mt-1 text-sm text-muted-foreground">Les actualités de CorrigéPro apparaîtront ici.</p>
      </div>
    </AppShell>
  );
}
