import { createFileRoute } from "@tanstack/react-router";
import { ListChecks } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useIsAdmin, useSessionUser } from "@/hooks/useLicenceHub";

export const Route = createFileRoute("/_authenticated/tests")({
  head: () => ({ meta: [{ title: "Tests — CorrigéPro" }] }),
  component: TestsPage,
});

function TestsPage() {
  const { user } = useSessionUser();
  const { data: roles } = useIsAdmin(user?.id);
  return (
    <AppShell isAdmin={roles?.isAdmin ?? false} subtitle="Tests">
      <h1 className="text-3xl font-extrabold">Tests</h1>
      <div className="mt-8 rounded-3xl border border-dashed border-border p-12 text-center">
        <ListChecks className="mx-auto size-8 text-muted-foreground" />
        <p className="mt-3 font-semibold">Bientôt disponible</p>
        <p className="mt-1 text-sm text-muted-foreground">Des quiz et exercices pour vous entraîner arrivent.</p>
      </div>
    </AppShell>
  );
}
