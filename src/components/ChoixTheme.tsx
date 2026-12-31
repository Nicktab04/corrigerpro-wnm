import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

// Choix entre fond clair et fond sombre, gardé en mémoire sur l'appareil.
export function ChoixTheme() {
  const [sombre, setSombre] = useState(false);
  useEffect(() => setSombre(document.documentElement.classList.contains("dark")), []);

  function choisir(valeur: boolean) {
    setSombre(valeur);
    document.documentElement.classList.toggle("dark", valeur);
    try { localStorage.setItem("theme", valeur ? "sombre" : "clair"); } catch { /* mémoire indisponible */ }
  }

  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold">Apparence</h2>
      <div className="mt-3 grid grid-cols-2 gap-2 rounded-2xl border border-border bg-card p-1.5">
        {[{ valeur: false, nom: "Clair", Icone: Sun }, { valeur: true, nom: "Sombre", Icone: Moon }].map(({ valeur, nom, Icone }) => (
          <button key={nom} type="button" onClick={() => choisir(valeur)} aria-pressed={sombre === valeur}
            className={`flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-all active:scale-95 ${sombre === valeur ? "bg-primary text-primary-foreground shadow-md" : "text-muted-foreground"}`}>
            <Icone className="size-4" />{nom}
          </button>
        ))}
      </div>
    </section>
  );
}
