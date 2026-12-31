import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ListChecks } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { BoutonRetour } from "@/components/BoutonRetour";
import { ListeMatieres } from "@/components/ListeMatieres";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useIsAdmin, useProfile, useSessionUser } from "@/hooks/useLicenceHub";
import { supabase } from "@/integrations/supabase/client";
import { LEVELS, MAJORS, levelLabel, type Major } from "@/lib/licencehub";

export const Route = createFileRoute("/_authenticated/tests")({
  head: () => ({ meta: [{ title: "Tests — CorrigéPro" }] }),
  component: TestsPage,
});

function TestsPage() {
  const { user } = useSessionUser();
  const { data: roles } = useIsAdmin(user?.id);
  const { data: profile } = useProfile(user?.id);
  const [major, setMajor] = useState<string>("SEG");
  const [level, setLevel] = useState("2");
  const [matiere, setMatiere] = useState<string | null>(null);

  // Les matières des documents déjà publiés, comme dans Annales et Cours.
  const { data: documents } = useQuery({
    queryKey: ["documents", "matieres-tests", major, level],
    queryFn: async () => {
      const { data, error } = await supabase.from("documents").select("subject, major").eq("major", major as Major).eq("level", Number(level));
      if (error) throw error;
      return (data ?? []) as { subject: string; major: Major }[];
    },
  });

  // Par défaut : la filière et le niveau de l'étudiant.
  useEffect(() => {
    if (profile) { setMajor(profile.major); setLevel(String(profile.level)); }
  }, [profile]);

  return (
    <AppShell isAdmin={roles?.isAdmin ?? false} subtitle="Tests">
      {matiere ? (
        <>
          <BoutonRetour texte="Toutes les matières" onClick={() => setMatiere(null)} />
          <h1 className="text-3xl font-extrabold">{matiere}</h1>
          <div className="mt-8 rounded-3xl border border-dashed border-border p-12 text-center">
            <ListChecks className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-3 font-semibold">Test bientôt disponible</p>
          </div>
        </>
      ) : (
        <>
          <h1 className="text-3xl font-extrabold">Tests</h1>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <Select value={major} onValueChange={setMajor}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{MAJORS.map((m) => <SelectItem key={m.key} value={m.key}>{m.key}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={level} onValueChange={setLevel}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{LEVELS.map((l) => <SelectItem key={l} value={String(l)}>{levelLabel(l)}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <ListeMatieres major={major} level={level} documents={documents ?? []} onSelect={setMatiere} />
        </>
      )}
    </AppShell>
  );
}
