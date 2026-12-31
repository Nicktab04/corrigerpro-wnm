import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ArrowLeft, Download, Eye, FileText, Loader2, Lock, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/AppShell";
import { DocumentViewerDialog } from "@/components/DocumentViewerDialog";
import { ListeMatieres } from "@/components/ListeMatieres";
import { BOUTON_CLAIR, BOUTON_PLEIN } from "@/lib/couleurs-filieres";
import { simplifier } from "@/lib/matieres";
import { LinkCourseDialog } from "@/components/LinkCourseDialog";
import { UploadDocumentDialog } from "@/components/UploadDocumentDialog";
import { UnlockButton, UnlockDialog } from "@/components/UnlockDialog";
import { PriceEditor } from "@/components/PriceEditor";
import { PaymentNotices } from "@/components/PaymentNotices";
import { PhoneAppCard } from "@/components/PhoneAppCard";
import { useMyUnlocks } from "@/hooks/usePayments";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { deliverDocument } from "@/lib/document-download";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import {
  openDocument,
  prepareDocumentDownload,
  useIsAdmin,
  useProfile,
  useSessionUser,
} from "@/hooks/useLicenceHub";
import {
  FILTER_KINDS,
  LEVELS,
  MAJORS,
  isLocked,
  isPremiumKind,
  kindLabel,
  levelLabel,
  majorStyle,
  type DocKind,
  type DocumentRow,
  type Major,
} from "@/lib/licencehub";
import { Checkbox } from "@/components/ui/checkbox";
import { useSubscriptionClock } from "@/hooks/useSubscriptionClock";
import { studentDestination } from "@/lib/student-access";
import { readWaveReturn } from "@/lib/wave-payment";

function FreeToggle({
  checked,
  onChange,
  label = "Rendre ce document gratuit",
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label?: string;
}) {
  return (
    <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
      <Checkbox checked={checked} onCheckedChange={(v) => onChange(v === true)} />
      {label}
    </label>
  );
}

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Mes annales — CorrigéPro" },
      {
        name: "description",
        content: "Filtrez les sujets d'examens et corrections par filière, niveau, matière et année.",
      },
      { property: "og:title", content: "Mes annales — CorrigéPro" },
      {
        property: "og:description",
        content: "Filtrez les sujets d'examens et corrections par filière, niveau, matière et année.",
      },
    ],
  }),
  validateSearch: (search: Record<string, unknown>): { doc?: string; section?: "cours"; matiere?: string } => ({
    ...(typeof search["matiere"] === "string" ? { matiere: search["matiere"] } : {}),
    ...(typeof search["doc"] === "string" ? { doc: search["doc"] } : {}),
    ...(search["section"] === "cours" ? { section: "cours" as const } : {}),
  }),
  component: Dashboard,
});

function Dashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { doc: requestedDocId, section, matiere } = Route.useSearch();
  // Annales : sujets et corrections. Cours : cours, TD et résumés.
  const sectionKinds: DocKind[] = section === "cours" ? ["cours", "td", "resume"] : ["exam", "correction"];
  const { user } = useSessionUser();
  const { data: profile, isLoading: profileLoading } = useProfile(user?.id);
  const subscriptionNow = useSubscriptionClock(profile?.subscription_expires_at);
  const rolesQuery = useIsAdmin(user?.id);
  const roles = rolesQuery.data;
  const rolesResolved = Boolean(user) && (rolesQuery.isSuccess || rolesQuery.isError);
  const isAdmin = roles?.isAdmin ?? false;
  const canUpload = isAdmin || (roles?.canUpload ?? false);

  const [major, setMajor] = useState<Major | "all">("all");
  const [level, setLevel] = useState<string>("all");
  const [kind, setKind] = useState<DocKind | "all">("all");
  const [search, setSearch] = useState("");
  const [viewerDocument, setViewerDocument] = useState<DocumentRow | null>(null);
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [readyDownload, setReadyDownload] = useState<{ document: DocumentRow; file: File } | null>(null);
  const [unlockDocument, setUnlockDocument] = useState<DocumentRow | null>(null);

  useEffect(() => {
    if (!user) return;
    const saved = readWaveReturn(window.sessionStorage, user.id);
    if (!saved) return;
    let cancelled = false;
    void supabase.from("documents").select("*").eq("id", saved.documentId).maybeSingle().then(({ data, error }) => {
      if (cancelled) return;
      if (error) {
        toast.error("Impossible de retrouver le paiement. Rouvrez le document pour envoyer votre capture.");
        return;
      }
      if (data) setUnlockDocument(data as DocumentRow);
    });
    return () => { cancelled = true; };
  }, [user]);

  useEffect(() => {
    if (profileLoading || !rolesResolved) return;
    if (isAdmin) return;
    const destination = studentDestination(profile?.status);
    if (destination !== "/dashboard") navigate({ to: destination, replace: true });
  }, [profile, profileLoading, rolesResolved, isAdmin, navigate]);


  useEffect(() => {
    if (profile) {
      setMajor(profile.major);
      setLevel(String(profile.level));
    }
  }, [profile]);

  // En changeant d'onglet, on remet le filtre "Type" à zéro.
  useEffect(() => { setKind("all"); setSearch(""); }, [section, matiere]);

  const ouvrirMatiere = (nom?: string) =>
    void navigate({ to: "/dashboard", search: { ...(section ? { section } : {}), ...(nom ? { matiere: nom } : {}) } });

  const approved = isAdmin || profile?.status === "approved";

  const { data: allDocuments, isLoading } = useQuery({
    queryKey: ["documents", section ?? "annales", major, level],
    enabled: Boolean(approved),
    queryFn: async () => {
      let query = supabase
        .from("documents")
        .select("*")
        .in("kind", sectionKinds)
        .order("year", { ascending: false })
        .order("created_at", { ascending: false });
      if (major !== "all") query = query.eq("major", major);
      if (level !== "all") query = query.eq("level", Number(level));
      const { data, error } = await query;
      if (error) throw error;
      const rows = (data ?? []) as DocumentRow[];
      // Les TD et Résumés rattachés à un cours ne s'affichent pas comme
      // documents indépendants : ils restent accessibles via la carte du cours.
      const { data: links, error: linksError } = await supabase
        .from("documents")
        .select("td_id, resume_id")
        .or("td_id.not.is.null,resume_id.not.is.null");
      if (linksError) throw linksError;
      const linkedIds = new Set(
        (links ?? []).flatMap((d) => [d.td_id, d.resume_id].filter(Boolean) as string[]),
      );
      return rows.filter((d) => !linkedIds.has(d.id));
    },
  });

  // Les documents de la matière choisie, avec le type et la recherche.
  const documents = (allDocuments ?? []).filter((d) =>
    matiere !== undefined &&
    simplifier(d.subject) === simplifier(matiere) &&
    (kind === "all" || d.kind === kind) &&
    simplifier(d.title).includes(simplifier(search)));

  const linkedIds = Array.from(
    new Set(
      (allDocuments ?? []).flatMap((d) => [d.td_id, d.resume_id].filter(Boolean) as string[]),
    ),
  );

  const { data: linkedDocs } = useQuery({
    queryKey: ["linked-documents", linkedIds.join(",")],
    enabled: Boolean(approved) && linkedIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("documents").select("*").in("id", linkedIds);
      if (error) throw error;
      return (data ?? []) as DocumentRow[];
    },
  });

  const byId = new Map((linkedDocs ?? []).concat(allDocuments ?? []).map((d) => [d.id, d]));
  const linkedTd = (doc: DocumentRow) => (doc.td_id ? byId.get(doc.td_id) : undefined);
  const linkedResume = (doc: DocumentRow) => (doc.resume_id ? byId.get(doc.resume_id) : undefined);
  const { data: unlocked } = useMyUnlocks(user?.id);
  const locked = (doc: DocumentRow) => isLocked(doc, { isAdmin, plan: profile?.plan, expiresAt: profile?.subscription_expires_at, now: subscriptionNow, unlocked });
  const linkExpiry = (doc: DocumentRow) => !isAdmin && isPremiumKind(doc.kind) && !doc.is_free && !unlocked?.has(doc.id) ? profile?.subscription_expires_at : undefined;

  useEffect(() => {
    if (readyDownload && isLocked(readyDownload.document, { isAdmin, plan: profile?.plan, expiresAt: profile?.subscription_expires_at, now: subscriptionNow, unlocked })) {
      setReadyDownload(null);
    }
  }, [subscriptionNow, profile, isAdmin, unlocked, readyDownload]);

  useEffect(() => {
    if (viewerDocument && isLocked(viewerDocument, { isAdmin, plan: profile?.plan, expiresAt: profile?.subscription_expires_at, now: subscriptionNow, unlocked })) {
      setViewerDocument(null);
      setViewerUrl(null);
    }
  }, [subscriptionNow, profile, isAdmin, unlocked, viewerDocument]);

  async function toggleFree(doc: DocumentRow, value: boolean) {
    const { error } = await supabase.from("documents").update({ is_free: value }).eq("id", doc.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["documents"] });
    await queryClient.invalidateQueries({ queryKey: ["linked-documents"] });
    toast.success(value ? "Document rendu gratuit" : "Document réservé aux payants");
  }

  async function view(doc: DocumentRow) {
    if (locked(doc)) {
      setUnlockDocument(doc);
      return;
    }
    setViewerDocument(doc);
    setViewerUrl(null);
    try {
      const url = await openDocument(doc.storage_path, linkExpiry(doc));
      setViewerUrl(url);
    } catch {
      setViewerDocument(null);
      toast.error("Impossible d'ouvrir ce fichier");
    }
  }

  // Ouverture directe depuis « Mes achats » (?doc=id).
  useEffect(() => {
    if (!requestedDocId || !user || profileLoading || !rolesResolved || unlocked === undefined) return;
    let cancelled = false;
    void supabase.from("documents").select("*").eq("id", requestedDocId).maybeSingle().then(({ data }) => {
      if (cancelled) return;
      navigate({ to: "/dashboard", search: {}, replace: true });
      if (data) void view(data as DocumentRow);
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedDocId, user, profileLoading, rolesResolved, unlocked]);

  async function download(doc: DocumentRow) {
    if (locked(doc)) {
      setUnlockDocument(doc);
      return;
    }
    setDownloadingId(doc.id);
    try {
      const file = await prepareDocumentDownload(doc.storage_path, doc.title);
      // A slow transfer can consume Safari's user activation. In that case,
      // keep the file ready and save from a fresh, synchronous button click.
      if (locked(doc)) return;
      const expiry = linkExpiry(doc);
      if (expiry && Date.parse(expiry) <= Date.now()) return;
      if (navigator.userActivation?.isActive) {
        await deliverDocument(file);
      } else {
        setReadyDownload({ document: doc, file });
      }
    } catch {
      toast.error("Impossible de télécharger ce fichier. Réessayez.");
    } finally {
      setDownloadingId(null);
    }
  }

  async function remove(doc: DocumentRow) {
    const { error } = await supabase.from("documents").delete().eq("id", doc.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    await supabase.storage.from("documents").remove([doc.storage_path]);
    await queryClient.invalidateQueries({ queryKey: ["documents"] });
    toast.success("Document supprimé");
  }

  return (
    <AppShell isAdmin={isAdmin} subtitle={profile ? `${profile.prenom} ${profile.nom}` : "Espace admin"}>
      {matiere !== undefined ? (
        <Button variant="ghost" className="mb-3 -ml-3" onClick={() => ouvrirMatiere()}>
          <ArrowLeft className="mr-2 size-4" />Toutes les matières
        </Button>
      ) : null}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">{matiere ?? (section === "cours" ? "Cours, TD et résumés" : "Annales et corrections")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {profile
              ? `Votre filière : ${profile.major} — ${levelLabel(profile.level)}. Vous pouvez consulter toutes les filières.`
              : "Toutes les filières et tous les niveaux."}
          </p>
        </div>
        {canUpload && user ? <UploadDocumentDialog userId={user.id} /> : null}
      </div>

      {user && !isAdmin ? <PaymentNotices userId={user.id} documents={byId} /> : null}
      {user && !isAdmin ? <PhoneAppCard userId={user.id} /> : null}

      <div className="mt-8 grid gap-3 rounded-3xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Select value={major} onValueChange={(v) => setMajor(v as Major | "all")}>
          <SelectTrigger>
            <SelectValue placeholder="Filière" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes les filières</SelectItem>
            {MAJORS.map((m) => (
              <SelectItem key={m.key} value={m.key}>
                {m.key} — {m.full}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={level} onValueChange={setLevel}>
          <SelectTrigger>
            <SelectValue placeholder="Niveau" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les niveaux</SelectItem>
            {LEVELS.map((l) => (
              <SelectItem key={l} value={String(l)}>
                {levelLabel(l)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {matiere !== undefined ? <Select value={kind} onValueChange={(v) => setKind(v as DocKind | "all")}>
          <SelectTrigger>
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les types</SelectItem>
            {FILTER_KINDS.filter((k) => sectionKinds.includes(k)).map((k) => (
              <SelectItem key={k} value={k}>
                {kindLabel(k)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select> : null}
        <Input
          placeholder={matiere === undefined ? "Chercher une matière…" : "Chercher un titre…"}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {isLoading ? (
        <Loader2 className="mt-10 size-5 animate-spin text-muted-foreground" />
      ) : matiere === undefined ? (
        <ListeMatieres major={major} level={level} recherche={search} documents={allDocuments} onSelect={ouvrirMatiere} />
      ) : documents.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-border p-12 text-center">
          <FileText className="mx-auto size-8 text-muted-foreground" />
          {level === "3" ? (
            <>
              <p className="mt-3 font-semibold">Document non disponible pour le moment</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Les documents de Licence 3 arrivent bientôt. Consultez ultérieurement.
              </p>
            </>
          ) : (
            <>
              <p className="mt-3 font-semibold">Aucun document pour ces filtres</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Élargissez la recherche ou revenez après le prochain dépôt.
              </p>
            </>
          )}
        </div>
      ) : (
        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {documents.map((doc) => {
            const style = majorStyle(doc.major);
            return (
              <article
                key={doc.id}
                className={`flex flex-col overflow-hidden rounded-3xl border bg-card ${style.border}`}
              >
                <div className={`h-1.5 bg-gradient-to-r ${style.gradient}`} />
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className={`${style.bg} text-white`}>{doc.major}</Badge>
                    <Badge variant="secondary">{levelLabel(doc.level)}</Badge>
                    <Badge variant="outline">{kindLabel(doc.kind)}</Badge>
                    <span className="text-xs text-muted-foreground">{doc.year}</span>
                  </div>
                  <h2 className="mt-3 text-base font-bold">{doc.title}</h2>
                  <p className="text-sm text-muted-foreground">{doc.subject}</p>
                  {locked(doc) ? (
                    <div className="mt-4 flex flex-wrap gap-2 pt-1">
                      <UnlockButton document={doc} onClick={() => setUnlockDocument(doc)} />
                    </div>
                  ) : (
                  <div className="mt-4 flex flex-wrap gap-2 pt-1">
                    <Button size="sm" variant="outline" className={BOUTON_CLAIR[doc.major]} onClick={() => view(doc)}>
                      <Eye className="mr-1.5 size-4" />{" "}
                      {doc.kind === "cours" ? "Voir le Cours" : "Consulter"}
                    </Button>
                    {doc.kind === "cours" && linkedTd(doc) ? (
                      <Button size="sm" variant="outline" className={BOUTON_CLAIR[doc.major]} onClick={() => view(linkedTd(doc)!)}>
                        <Eye className="mr-1.5 size-4" /> Voir le TD
                      </Button>
                    ) : null}
                    {doc.kind === "cours" && linkedResume(doc) ? (
                      locked(linkedResume(doc)!) ? (
                        <UnlockButton
                          document={linkedResume(doc)!}
                          label="Débloquer le Résumé"
                          onClick={() => setUnlockDocument(linkedResume(doc)!)}
                        />
                      ) : (
                        <Button size="sm" variant="outline" className={BOUTON_CLAIR[doc.major]} onClick={() => view(linkedResume(doc)!)}>
                          <Eye className="mr-1.5 size-4" /> Voir le Résumé
                        </Button>
                      )
                    ) : null}
                    <Button size="sm" className={BOUTON_PLEIN[doc.major]} onClick={() => download(doc)} disabled={downloadingId === doc.id}>
                      {downloadingId === doc.id ? (
                        <Loader2 className="mr-1.5 size-4 animate-spin" />
                      ) : (
                        <Download className="mr-1.5 size-4" />
                      )}
                      Télécharger
                    </Button>
                    {isAdmin && doc.kind === "cours" ? <LinkCourseDialog course={doc} /> : null}
                    {isAdmin ? (
                      <Button size="sm" variant="ghost" onClick={() => remove(doc)}>
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    ) : null}
                  </div>
                  )}
                  {isAdmin && isPremiumKind(doc.kind) ? (
                    <>
                      <FreeToggle checked={Boolean(doc.is_free)} onChange={(v) => toggleFree(doc, v)} />
                      {!doc.is_free ? <PriceEditor document={doc} /> : null}
                    </>
                  ) : null}
                  {isAdmin && doc.kind === "cours" && linkedResume(doc) ? (
                    <>
                      <FreeToggle
                        label="Rendre le Résumé gratuit"
                        checked={Boolean(linkedResume(doc)!.is_free)}
                        onChange={(v) => toggleFree(linkedResume(doc)!, v)}
                      />
                      {!linkedResume(doc)!.is_free ? (
                        <PriceEditor document={linkedResume(doc)!} label="Prix du Résumé" />
                      ) : null}
                    </>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
      <DocumentViewerDialog
        document={viewerDocument}
        url={viewerUrl}
        watermark="CorrigéPro"
        open={Boolean(viewerDocument)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setViewerDocument(null);
            setViewerUrl(null);
          }
        }}
        onDownload={() => {
          if (viewerDocument) void download(viewerDocument);
        }}
        downloading={Boolean(viewerDocument && downloadingId === viewerDocument.id)}
      />
      <AlertDialog open={Boolean(readyDownload)} onOpenChange={(open) => { if (!open) setReadyDownload(null); }}>
        <AlertDialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-lg">
          <AlertDialogTitle>Fichier prêt</AlertDialogTitle>
          <AlertDialogDescription className="break-words">{readyDownload?.file.name}</AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <Button onClick={() => {
              if (!readyDownload || locked(readyDownload.document)) { setReadyDownload(null); return; }
              void deliverDocument(readyDownload.file).then(() => setReadyDownload(null)).catch(() => toast.error("Impossible d’enregistrer le fichier. Réessayez."));
            }}><Download /> Télécharger</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <UnlockDialog
        document={unlockDocument}
        onOpenChange={(o) => {
          if (!o) setUnlockDocument(null);
        }}
      />
    </AppShell>
  );
}
