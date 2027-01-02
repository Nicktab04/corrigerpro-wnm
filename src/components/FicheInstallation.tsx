import { Video } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VIDEOS } from "@/lib/videos";

const GUIDES = [
  { id: "iphone", nom: "iPhone (Safari)", video: VIDEOS.iphone, etapes: [
    "Ouvre le site dans Safari",
    "Appuie sur les 3 points en bas à droite",
    "Appuie sur le bouton Partager (carré avec flèche)",
    "Fais défiler et appuie sur « Sur l’écran d’accueil »",
    "Appuie sur « Ajouter »",
  ] },
  { id: "android", nom: "Android (Chrome)", video: VIDEOS.android, etapes: [
    "Ouvre le site dans Chrome",
    "Appuie sur les 3 points en haut à droite ⋮",
    "Appuie sur « Installer l’application » ou « Ajouter à l’écran d’accueil »",
    "Appuie sur Installer ou Confirmer",
  ] },
];

export function FicheInstallation({ open, onOpenChange, ios, onInstaller }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ios: boolean;
  /** Présent quand le téléphone permet l'installation en un toucher (Android). */
  onInstaller?: (() => void) | undefined;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto rounded-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Installer CorrigéPro</DialogTitle>
          <DialogDescription>Choisis ton téléphone.</DialogDescription>
        </DialogHeader>
        <Tabs defaultValue={ios ? "iphone" : "android"}>
          <TabsList className="grid h-auto w-full grid-cols-2">
            {GUIDES.map((g) => <TabsTrigger key={g.id} value={g.id} className="h-10">{g.nom}</TabsTrigger>)}
          </TabsList>
          {GUIDES.map((g) => (
            <TabsContent key={g.id} value={g.id} className="mt-4 space-y-4">
              {g.id === "android" && onInstaller ? (
                <Button className="w-full" onClick={onInstaller}>Installer maintenant</Button>
              ) : null}
              <ol className="space-y-3">
                {g.etapes.map((etape, i) => (
                  <li key={etape} className="flex gap-3 text-sm">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{i + 1}</span>
                    <span className="pt-1">{etape}</span>
                  </li>
                ))}
              </ol>
              <p className="rounded-xl bg-accent p-3 text-sm font-bold">
                Allez ensuite sur le menu de votre téléphone pour voir l’application CorrigéPro.
              </p>
              {g.video ? (
                <video controls playsInline preload="metadata" src={g.video} className="w-full rounded-xl" />
              ) : (
                <div className="grid aspect-video place-items-center rounded-xl border-2 border-dashed border-border text-sm text-muted-foreground">
                  <span className="flex flex-col items-center gap-2"><Video className="size-6" />Vidéo tutoriel bientôt disponible</span>
                </div>
              )}
            </TabsContent>
          ))}
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
