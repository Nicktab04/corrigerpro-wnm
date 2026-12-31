// LISTE DES MATIÈRES, par filière et niveau ("SEG-2" = SEG, Licence 2).
// Pour AJOUTER une matière : copie une ligne et change le nom (garde les guillemets et la virgule).
// Pour SUPPRIMER une matière : efface sa ligne.
export type Groupe = { titre: string; matieres: string[] };

export const MATIERES: Record<string, Groupe[]> = {
  "SEG-2": [
    { titre: "Semestre 3", matieres: [
      "Équilibres concurrentiels",
      "Externalités et biens publics",
      "Microéconomie avancée",
      "Politique de l'emploi et protection sociale",
      "Éléments d'optimisation",
      "Analyse combinatoire et variables aléatoires",
      "Équations différentielles",
      "Optimisation statique",
      "Anglais",
      "Informatique",
      "Droit des affaires",
      "Droit des sociétés coopératives",
      "Techniques de recherche d'emploi",
    ] },
    { titre: "Semestre 4 · Tronc commun", matieres: [
      "Statistiques inférentielles",
      "Séries et intégrales",
      "Initiation à la gestion des ressources humaines",
      "Finance publique",
      "Banque et marchés financiers",
      "Initiation aux mathématiques financières",
      "Pensée économique contemporaine",
      "Organisation sociale",
    ] },
    { titre: "Semestre 4 · Option Économie", matieres: [
      "Politique macroéconomique conjoncturelle",
      "Macroéconomie monétaire",
      "Introduction à l'économie du développement",
      "Économie internationale",
    ] },
    { titre: "Semestre 4 · Option Gestion", matieres: [
      "Travaux de fin d'exercice",
      "États de synthèse du système normal et SMT",
      "Comptabilité analytique",
      "Analyse et gestion financière",
    ] },
  ],
  "AGRO-2": [
    { titre: "Semestre 3", matieres: [
      "Chimie organique générale",
      "Chimie organique structurale",
      "Minéralogie",
      "Pétrographie",
      "Études fondamentales en génétique",
      "Mutation génétique",
      "Structure et propriétés des macromolécules",
      "Enzymologie",
      "Bioénergétique",
      "Transport transmembranaire et épithéliale",
      "Tissus nerveux",
      "Tissus musculaires et contraction",
      "Probabilités",
      "Statistiques",
      "Anglais",
      "Informatique",
    ] },
    { titre: "Semestre 4", matieres: [
      "Montages en physique",
      "Physique des particules",
      "Transferts thermiques",
      "Anatomie et reproduction des cormophytes",
      "Anatomie et reproduction des thallophytes",
      "Formation et évolution du sol",
      "Géomorphologie-Cartographie",
      "Hydrogéologie",
      "Hydrologie",
      "Protozoaires",
      "Métazoaires",
      "Paléontologie",
      "Stratigraphie",
      "Nutrition hydrique et minérale",
      "Nutrition carbonée et minérale azotée",
    ] },
    { titre: "Semestre 4 · UE libre", matieres: [
      "Secourisme",
      "Notion de microbiologie",
      "Droit foncier",
      "Développement durable",
      "Montage de projet",
    ] },
  ],
};

// "all" = toutes les filières ou tous les niveaux (réglage par défaut de l'administrateur).
export function groupesMatieres(major: string, level: string | number): Groupe[] {
  return Object.entries(MATIERES).flatMap(([cle, groupes]) => {
    const [filiere, niveau] = cle.split("-");
    if ((major !== "all" && major !== filiere) || (level !== "all" && String(level) !== niveau)) return [];
    const prefixe = major === "all" || level === "all" ? `${filiere} L${niveau} · ` : "";
    return groupes.map((g) => ({ titre: prefixe + g.titre, matieres: g.matieres }));
  });
}

/** Compare deux noms sans tenir compte des majuscules, accents et apostrophes. */
export const simplifier = (texte: string) =>
  texte.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/’/g, "'").replace(/\s+/g, " ").trim();
