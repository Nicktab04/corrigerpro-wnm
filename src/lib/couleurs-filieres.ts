// LES COULEURS DES BOUTONS, par filière. Modifie ici pour changer les couleurs.
import type { Major } from "@/lib/licencehub";

/** Bouton plein : fond coloré, texte blanc. */
export const BOUTON_PLEIN: Record<Major, string> = {
  SEG: "bg-gradient-to-br from-seg to-seg/75 text-white shadow-lg shadow-seg/30",
  PC: "bg-gradient-to-br from-pc to-pc/75 text-white shadow-lg shadow-pc/30",
  AGRO: "bg-gradient-to-br from-agro to-agro/75 text-white shadow-lg shadow-agro/30",
};

/** Bouton clair : fond pâle, bordure et texte colorés. */
export const BOUTON_CLAIR: Record<Major, string> = {
  SEG: "border-2 border-seg/40 bg-seg-soft text-seg hover:bg-seg-soft hover:text-seg dark:text-white dark:hover:text-white",
  PC: "border-2 border-pc/40 bg-pc-soft text-pc hover:bg-pc-soft hover:text-pc dark:text-white dark:hover:text-white",
  AGRO: "border-2 border-agro/40 bg-agro-soft text-agro hover:bg-agro-soft hover:text-agro dark:text-white dark:hover:text-white",
};
