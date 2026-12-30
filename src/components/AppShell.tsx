import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { BookOpen, GraduationCap, House, Library, ListChecks, LogOut, UserRound } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { NotificationInvitation } from "@/components/NotificationInvitation";
import { SecurityAlerts } from "@/components/AccountSecurity";
import { AdminMfaGate } from "@/components/AdminMfaGate";
import { supabase } from "@/integrations/supabase/client";

// Les 5 boutons de navigation, dans l'ordre. Chacun a sa couleur.
const TABS = [
  { id: "accueil", label: "Accueil", to: "/accueil", search: {}, Icon: House, color: "text-blue-600", pill: "bg-blue-100" },
  { id: "annales", label: "Annales", to: "/dashboard", search: {}, Icon: BookOpen, color: "text-violet-600", pill: "bg-violet-100" },
  { id: "cours", label: "Cours", to: "/dashboard", search: { section: "cours" }, Icon: Library, color: "text-emerald-600", pill: "bg-emerald-100" },
  { id: "tests", label: "Tests", to: "/tests", search: {}, Icon: ListChecks, color: "text-orange-600", pill: "bg-orange-100" },
  { id: "compte", label: "Compte", to: "/profile", search: {}, Icon: UserRound, color: "text-pink-600", pill: "bg-pink-100" },
] as const;

export function AppShell({
  children,
  isAdmin = false,
  subtitle,
}: {
  children: ReactNode;
  isAdmin?: boolean;
  subtitle?: string;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Quel bouton est actif ? On regarde l'adresse de la page.
  const location = useRouterState({ select: (state) => state.location });
  const isActive = (tab: (typeof TABS)[number]) =>
    location.pathname === tab.to &&
    (tab.to !== "/dashboard" || (location.search as { section?: string }).section === (tab.id === "cours" ? "cours" : undefined));
  const onAccount = location.pathname === "/profile";

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-card/90 backdrop-blur">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-3 sm:flex sm:justify-between sm:gap-4 sm:px-5 sm:py-4">
          <Link to="/dashboard" className="flex min-w-0 items-center gap-2">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
              <GraduationCap className="size-5" />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-display font-bold leading-none">CorrigéPro</span>
              {subtitle ? (
                <span className="block truncate text-xs text-muted-foreground">{subtitle}</span>
              ) : null}
            </span>
          </Link>
          <div className="flex items-center gap-2">
            {/* Ordinateur : les mêmes 5 boutons en haut. */}
            <nav className="hidden items-center gap-1 sm:flex">
              {TABS.map((tab) => (
                <Link key={tab.id} to={tab.to} search={tab.search} className={`flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium ${isActive(tab) ? `${tab.pill} ${tab.color}` : "text-muted-foreground"}`}>
                  <tab.Icon className="size-5" />
                  {tab.label}
                </Link>
              ))}
            </nav>
            {/* Déconnexion : visible sur la page Compte. */}
            {onAccount ? (
              <Button variant="outline" onClick={signOut} className="h-10 gap-2 rounded-xl hover:text-destructive">
                <LogOut className="size-4" />
                Déconnexion
              </Button>
            ) : null}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 pt-6 pb-28 sm:py-10"><SecurityAlerts />{isAdmin ? <AdminMfaGate>{children}</AdminMfaGate> : children}</main>
      {/* Téléphone : la barre de navigation en bas. */}
      <nav aria-label="Navigation principale" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] shadow-lg sm:hidden">
        {TABS.map((tab) => (
          <Link key={tab.id} to={tab.to} search={tab.search} className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold active:scale-95 ${tab.color}`}>
            <span className={`grid h-8 w-12 place-items-center rounded-full ${isActive(tab) ? tab.pill : ""}`}>
              <tab.Icon className="size-5" />
            </span>
            {tab.label}
          </Link>
        ))}
      </nav>
      <NotificationInvitation />
    </div>
  );
}
