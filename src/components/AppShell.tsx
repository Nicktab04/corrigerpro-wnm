import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { BookOpen, GraduationCap, ShoppingBag, LogOut, ShieldCheck, UserRound } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { NotificationInvitation } from "@/components/NotificationInvitation";
import { SecurityAlerts } from "@/components/AccountSecurity";
import { AdminMfaGate } from "@/components/AdminMfaGate";
import { supabase } from "@/integrations/supabase/client";

/**
 * Nav item that reads as a real button: visible fill + border, a 44px tap
 * target on mobile, a text label from the small breakpoint up, and a clear
 * hover / press / active-route state.
 */
const NAV_ITEM =
  "h-11 w-11 shrink-0 rounded-xl border border-border bg-secondary text-secondary-foreground shadow-sm " +
  "transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-primary/10 hover:text-primary " +
  "active:translate-y-0 active:scale-95 " +
  "data-[status=active]:border-primary data-[status=active]:bg-primary data-[status=active]:text-primary-foreground " +
  "sm:h-10 sm:w-auto sm:gap-2 sm:px-3.5 [&_svg]:size-5";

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
          <nav className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Button asChild variant="ghost" size="icon" className={NAV_ITEM}>
              <Link to="/dashboard" aria-label="Annales" title="Annales">
                <BookOpen />
                <span className="hidden sm:inline">Annales</span>
              </Link>
            </Button>
            {!isAdmin ? (
              <Button asChild variant="ghost" size="icon" className={NAV_ITEM}>
                <Link to="/purchases" aria-label="Mes achats" title="Mes achats">
                  <ShoppingBag />
                  <span className="hidden sm:inline">Mes achats</span>
                </Link>
              </Button>
            ) : null}
            {isAdmin ? (
              <Button asChild variant="ghost" size="icon" className={NAV_ITEM}>
                <Link to="/admin" aria-label="Administration" title="Administration">
                  <ShieldCheck />
                  <span className="hidden sm:inline">Administration</span>
                </Link>
              </Button>
            ) : null}
            <Button asChild variant="ghost" size="icon" className={NAV_ITEM}>
              <Link to="/profile" aria-label="Mon profil" title="Mon profil">
                <UserRound />
                <span className="hidden sm:inline">Mon profil</span>
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={signOut}
              aria-label="Quitter"
              title="Quitter"
              className={
                NAV_ITEM +
                " hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
              }
            >
              <LogOut />
              <span className="hidden sm:inline">Quitter</span>
            </Button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-10"><SecurityAlerts />{isAdmin ? <AdminMfaGate>{children}</AdminMfaGate> : children}</main>
      <NotificationInvitation />
    </div>
  );
}
