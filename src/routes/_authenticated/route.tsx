import { createFileRoute, redirect, Outlet, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CreditCard, FileText, LayoutDashboard, LifeBuoy, LogOut, Menu, Settings, ArrowLeftRight, Wallet, ListOrdered, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/veloce/Logo";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { meQuery, notificationsQuery } from "@/lib/data";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
  },
  component: Shell,
});

const nav = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/accounts", label: "Accounts", icon: Wallet },
  { to: "/transfer", label: "Transfer", icon: ArrowLeftRight },
  { to: "/transactions", label: "Transactions", icon: ListOrdered },
  { to: "/cards", label: "Cards", icon: CreditCard },
  { to: "/statements", label: "Statements", icon: FileText },
  { to: "/verification", label: "Verification", icon: ShieldCheck },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/support", label: "Support", icon: LifeBuoy },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

function NavList({ onNav }: { onNav?: () => void }) {
  const { data: me } = useQuery(meQuery);
  const { data: notes } = useQuery(notificationsQuery);
  const unread = notes?.filter((n) => !n.read).length ?? 0;
  const qc = useQueryClient();
  const navigate = useNavigate();
  async function signOut() {
    await qc.cancelQueries(); qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }
  return (
    <div className="flex h-full flex-col bg-sidebar p-4 text-sidebar-foreground">
      <div className="px-2 py-3"><Logo light /></div>
      <nav className="mt-6 flex-1 space-y-1">
        {nav.map((n) => (
          <Link key={n.to} to={n.to} onClick={onNav}
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-sidebar-accent"
            activeProps={{ className: "bg-sidebar-accent text-sidebar-primary font-semibold" }}>
            <n.icon className="h-4 w-4" /> {n.label}
            {n.to === "/notifications" && unread > 0 && <span className="ml-auto rounded-full bg-sidebar-primary px-1.5 text-[10px] font-bold text-sidebar-primary-foreground">{unread}</span>}
          </Link>
        ))}
        {me?.isAdmin && (
          <Link to="/admin" onClick={onNav} className="mt-4 flex items-center gap-3 rounded-lg border border-sidebar-border px-3 py-2 text-sm hover:bg-sidebar-accent" activeProps={{ className: "bg-sidebar-accent text-sidebar-primary font-semibold" }}>
            <ShieldCheck className="h-4 w-4" /> Admin portal
          </Link>
        )}
      </nav>
      <div className="border-t border-sidebar-border pt-3">
        <div className="px-3 text-sm font-semibold">{me?.profile?.full_name || me?.user.email}</div>
        <div className="px-3 text-xs opacity-60">ID {me?.profile?.customer_id}</div>
        <button onClick={signOut} className="mt-2 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-sidebar-accent"><LogOut className="h-4 w-4" /> Sign out</button>
      </div>
    </div>
  );
}

function Shell() {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen bg-background md:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 md:block"><NavList /></aside>
      <header className="flex items-center justify-between bg-sidebar p-3 md:hidden">
        <Logo light />
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger className="rounded-md p-2 text-sidebar-foreground"><Menu /></SheetTrigger>
          <SheetContent side="left" className="w-64 border-0 p-0"><NavList onNav={() => setOpen(false)} /></SheetContent>
        </Sheet>
      </header>
      <main className="mx-auto max-w-6xl p-4 md:p-8 animate-rise"><Outlet /></main>
    </div>
  );
}
