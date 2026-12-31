import { BookMarked, ChevronRight } from "lucide-react";
import { BOUTON_PLEIN } from "@/lib/couleurs-filieres";
import type { Major } from "@/lib/licencehub";
import { MATIERES, groupesMatieres, simplifier } from "@/lib/matieres";

export function ListeMatieres({ major, level, recherche = "", documents, onSelect }: {
  major: string;
  level: string;
  recherche?: string;
  /** Documents existants : servent à compter et à ajouter les matières hors liste. */
  documents?: { subject: string; major: Major }[];
  onSelect: (matiere: string) => void;
}) {
  // La couleur vient de la filière choisie ; avec "toutes", on la cherche dans la liste ou le document.
  const couleur = (matiere: string) => {
    const doc = documents?.find((d) => simplifier(d.subject) === simplifier(matiere));
    const liste = Object.keys(MATIERES).find((k) => MATIERES[k]!.some((g) => g.matieres.includes(matiere)));
    const cle = (major !== "all" ? major : (liste?.split("-")[0] ?? doc?.major ?? "SEG")) as Major;
    return BOUTON_PLEIN[cle];
  };

  const groupes = groupesMatieres(major, level);
  const connues = new Set(groupes.flatMap((g) => g.matieres.map(simplifier)));
  const autres = new Map<string, string>();
  for (const doc of documents ?? []) {
    const cle = simplifier(doc.subject);
    if (!connues.has(cle)) autres.set(cle, doc.subject.trim());
  }
  const tous = autres.size
    ? [...groupes, { titre: groupes.length ? "Autres matières" : "Matières", matieres: [...autres.values()].sort((a, b) => a.localeCompare(b, "fr")) }]
    : groupes;
  const visibles = tous
    .map((g) => ({ ...g, matieres: g.matieres.filter((m) => simplifier(m).includes(simplifier(recherche))) }))
    .filter((g) => g.matieres.length > 0);

  if (!visibles.length) {
    return <p className="mt-8 rounded-3xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
      Aucune matière pour le moment. Choisissez une autre filière ou un autre niveau.
    </p>;
  }

  return <div className="mt-8 space-y-8">
    {visibles.map((groupe) => <section key={groupe.titre}>
      <h2 className="mb-3 text-sm font-bold text-muted-foreground">{groupe.titre}</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {groupe.matieres.map((matiere) => {
          return <button key={matiere} type="button" onClick={() => onSelect(matiere)}
            className={`flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl p-3 text-left transition active:scale-95 ${couleur(matiere)}`}>
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/20">
              <BookMarked className="size-5" />
            </span>
            <span className="min-w-0 flex-1 font-bold">{matiere}</span>
            <ChevronRight className="size-5 shrink-0 opacity-80" />
          </button>;
        })}
      </div>
    </section>)}
  </div>;
}
