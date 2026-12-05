import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";
import { AlertTriangle, Monitor, LogOut } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useSessionUser } from "@/hooks/useLicenceHub";
import { recordDeviceActivity } from "@/lib/abuse-security.functions";

export function SecurityAlerts() {
  const { user } = useSessionUser();
  const queryClient = useQueryClient();
  const heartbeat = useServerFn(recordDeviceActivity);
  const [unavailable, setUnavailable] = useState(false);
  const { data: alerts } = useQuery({
    queryKey: ["security-alerts", user?.id], enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase.from("security_alerts").select("*").is("acknowledged_at", null).order("created_at", { ascending: false }).limit(5);
      if (error) throw error;
      return data;
    },
  });
  useEffect(() => {
    if (!user) return;
    let inFlight = false;
    let mounted = true;
    const tick = async () => {
      if (document.visibilityState !== "visible" || inFlight) return;
      inFlight = true;
      try {
        let deviceId = localStorage.getItem("corrigepro:device-id");
        if (!deviceId) { deviceId = crypto.randomUUID(); localStorage.setItem("corrigepro:device-id", deviceId); }
        await heartbeat({ data: { deviceId } });
        if (mounted) { setUnavailable(false); void queryClient.invalidateQueries({ queryKey: ["security-alerts"] }); }
      } catch { if (mounted) setUnavailable(true); }
      finally { inFlight = false; }
    };
    void tick();
    const interval = window.setInterval(() => void tick(), 60_000);
    const onVisible = () => void tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => { mounted = false; clearInterval(interval); document.removeEventListener("visibilitychange", onVisible); };
  }, [user?.id, heartbeat, queryClient]);

  return <div className="mb-6 space-y-3">
    {unavailable && <p className="text-sm text-muted-foreground">La vérification des connexions est momentanément indisponible.</p>}
    {(alerts ?? []).map((alert) => <div key={alert.id} role="alert" className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
      <div className="min-w-0 flex-1"><p className="flex items-center gap-2 font-semibold text-destructive"><AlertTriangle className="size-5 shrink-0" />{alert.kind === "new_admin_device" ? "Connexion administrateur inhabituelle" : "Connexions simultanées à vérifier"}</p>
        <p className="mt-1 break-words text-sm">{alert.message}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(alert.created_at).toLocaleString("fr-FR")}</p>
        <p className="mt-2 text-sm">Si vous ne reconnaissez pas ces connexions, déconnectez vos appareils depuis votre profil et changez votre mot de passe.</p></div>
      <Button size="sm" variant="outline" onClick={async () => {
        const { error } = await supabase.rpc("acknowledge_security_alert", { _id: alert.id });
        if (error) toast.error("Impossible de fermer cette alerte.");
        else void queryClient.invalidateQueries({ queryKey: ["security-alerts"] });
      }}>Marquer comme lu</Button>
    </div>)}
  </div>;
}

export function AccountConnections() {
  const { user } = useSessionUser();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const { data: devices } = useQuery({ queryKey: ["account-devices", user?.id], enabled: Boolean(user), queryFn: async () => {
    if (!user) return [];
    const { data, error } = await supabase.from("account_devices").select("*").eq("user_id", user.id).order("last_seen", { ascending: false });
    if (error) throw error;
    return data;
  }});
  async function disconnect() {
    setBusy(true);
    const { error } = await supabase.auth.signOut({ scope: "global" });
    setBusy(false);
    if (error) { toast.error("Impossible de déconnecter les appareils."); return; }
    queryClient.clear();
    void navigate({ to: "/auth", replace: true });
  }
  return <section className="mt-10 border-t border-border pt-6"><h2 className="text-lg font-semibold">Vos connexions</h2>
    <ul className="my-4 divide-y divide-border">{(devices ?? []).map((device) => <li key={device.device_id} className="flex items-center gap-3 py-3 text-sm"><Monitor className="size-5 shrink-0 text-muted-foreground" /><div><p>{device.label}</p><p className="text-xs text-muted-foreground">Dernière activité : {new Date(device.last_seen).toLocaleString("fr-FR")}</p></div></li>)}</ul>
    {confirm ? <div className="space-y-3"><p className="text-sm">Vous devrez vous reconnecter sur vos appareils. Une session déjà ouverte peut rester valide jusqu’à l’expiration de son accès actuel.</p><div className="flex flex-wrap gap-2"><Button variant="destructive" disabled={busy} onClick={disconnect}>Confirmer la déconnexion</Button><Button variant="outline" disabled={busy} onClick={() => setConfirm(false)}>Annuler</Button></div></div>
    : <Button variant="outline" onClick={() => setConfirm(true)}><LogOut className="mr-2 size-4" />Déconnecter tous les appareils</Button>}
  </section>;
}