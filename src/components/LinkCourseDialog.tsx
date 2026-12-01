import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link2, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import type { DocumentRow } from "@/lib/licencehub";

const NONE = "none";

export function LinkCourseDialog({ course }: { course: DocumentRow }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tdId, setTdId] = useState(course.td_id ?? NONE);
  const [resumeId, setResumeId] = useState(course.resume_id ?? NONE);
  const [tdFile, setTdFile] = useState<File | null>(null);
  const [resumeFile, setResumeFile] = useState<File | null>(null);

  useEffect(() => {
    setTdId(course.td_id ?? NONE);
    setResumeId(course.resume_id ?? NONE);
  }, [course.td_id, course.resume_id]);

  const { data: linkable } = useQuery({
    queryKey: ["linkable-documents"],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select("id, title, subject, kind")
        .in("kind", ["td", "resume"])
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Pick<DocumentRow, "id" | "title" | "subject" | "kind">[];
    },
  });

  async function uploadLinked(file: File, kind: "td" | "resume") {
    let safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const ext = file.type === "application/pdf" ? "pdf" : file.type.startsWith("image/") ? file.type.split("/")[1] : "";
    if (ext && !/\.[a-z0-9]{2,5}$/i.test(safeName)) safeName += `.${ext.replace("jpeg", "jpg")}`;
    const path = `${course.major}/L${course.level}/${crypto.randomUUID()}-${safeName}`;
    const { error: upErr } = await supabase.storage.from("documents").upload(path, file);
    if (upErr) throw new Error(upErr.message);
    const { data: auth } = await supabase.auth.getUser();
    const { data, error } = await supabase
      .from("documents")
      .insert({
        title: `${kind === "td" ? "TD" : "Résumé"} — ${course.title}`,
        subject: course.subject,
        major: course.major,
        level: course.level,
        year: course.year,
        kind,
        storage_path: path,
        uploaded_by: auth.user?.id ?? null,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return data.id;
  }

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["documents"] });
    await queryClient.invalidateQueries({ queryKey: ["linked-documents"] });
    await queryClient.invalidateQueries({ queryKey: ["linkable-documents"] });
  }

  async function save() {
    setBusy(true);
    try {
      const td = tdFile ? await uploadLinked(tdFile, "td") : tdId === NONE ? null : tdId;
      const resume = resumeFile ? await uploadLinked(resumeFile, "resume") : resumeId === NONE ? null : resumeId;
      const { error } = await supabase.from("documents").update({ td_id: td, resume_id: resume }).eq("id", course.id);
      if (error) throw new Error(error.message);
      await refresh();
      toast.success("Documents associés mis à jour");
      setTdFile(null);
      setResumeFile(null);
      setOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Enregistrement impossible");
    } finally {
      setBusy(false);
    }
  }

  async function removeLinked(kind: "td" | "resume") {
    const id = kind === "td" ? course.td_id : course.resume_id;
    if (!id || !window.confirm(`Supprimer définitivement ${kind === "td" ? "ce TD" : "ce résumé"} ?`)) return;
    setBusy(true);
    try {
      const { error: unlinkErr } = await supabase
        .from("documents")
        .update(kind === "td" ? { td_id: null } : { resume_id: null })
        .eq("id", course.id);
      if (unlinkErr) throw new Error(unlinkErr.message);
      const { data: doc } = await supabase.from("documents").select("storage_path").eq("id", id).maybeSingle();
      const { error } = await supabase.from("documents").delete().eq("id", id);
      if (error) throw new Error(error.message);
      if (doc?.storage_path) await supabase.storage.from("documents").remove([doc.storage_path]);
      if (kind === "td") setTdId(NONE);
      else setResumeId(NONE);
      await refresh();
      toast.success(kind === "td" ? "TD supprimé" : "Résumé supprimé");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Suppression impossible");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost" aria-label="Rattacher un TD ou un résumé">
          <Link2 className="size-4" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Documents associés</DialogTitle>
          <DialogDescription>{course.title}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>TD associé</Label>
            <Select value={tdId} onValueChange={setTdId}>
              <SelectTrigger>
                <SelectValue placeholder="Aucun TD" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Aucun TD</SelectItem>
                {(linkable ?? [])
                  .filter((d) => d.kind === "td")
                  .map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.title} — {d.subject}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <Input type="file" accept="application/pdf,image/*" aria-label="Nouveau fichier le TD" onChange={(e) => setTdFile(e.target.files?.[0] ?? null)} />
            <p className="text-xs text-muted-foreground">Ou déposez un nouveau fichier : il remplacera la sélection ci-dessus.</p>
            {course.td_id ? (
              <Button type="button" size="sm" variant="ghost" className="text-destructive" disabled={busy} onClick={() => removeLinked("td")}>
                <Trash2 className="mr-1.5 size-4" /> Supprimer le TD
              </Button>
            ) : null}
          </div>
          <div className="space-y-2">
            <Label>Résumé associé</Label>
            <Select value={resumeId} onValueChange={setResumeId}>
              <SelectTrigger>
                <SelectValue placeholder="Aucun résumé" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Aucun résumé</SelectItem>
                {(linkable ?? [])
                  .filter((d) => d.kind === "resume")
                  .map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.title} — {d.subject}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <Input type="file" accept="application/pdf,image/*" aria-label="Nouveau fichier le résumé" onChange={(e) => setResumeFile(e.target.files?.[0] ?? null)} />
            <p className="text-xs text-muted-foreground">Ou déposez un nouveau fichier : il remplacera la sélection ci-dessus.</p>
            {course.resume_id ? (
              <Button type="button" size="sm" variant="ghost" className="text-destructive" disabled={busy} onClick={() => removeLinked("resume")}>
                <Trash2 className="mr-1.5 size-4" /> Supprimer le résumé
              </Button>
            ) : null}
          </div>
          <Button className="w-full" onClick={save} disabled={busy}>
            {busy && <Loader2 className="mr-2 size-4 animate-spin" />} Enregistrer
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
