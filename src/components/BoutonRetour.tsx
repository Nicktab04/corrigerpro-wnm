import { ArrowLeft } from "lucide-react";

export function BoutonRetour({ texte, onClick }: { texte: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className="mb-5 flex min-h-12 max-w-full cursor-pointer items-center gap-3 rounded-full border-2 border-primary bg-card py-1.5 pl-1.5 pr-5 text-left text-sm font-bold text-foreground shadow-md transition-all active:scale-95">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
        <ArrowLeft className="size-5" />
      </span>
      {texte}
    </button>
  );
}
