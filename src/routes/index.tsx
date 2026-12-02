import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ArrowLeftRight, CreditCard, FileText, ShieldCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/veloce/Logo";
import { VirtualCard } from "@/components/veloce/VirtualCard";
import { useQuery } from "@tanstack/react-query";
import { meQuery } from "@/lib/data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Veloce Bank | Digital Account Management" },
      { name: "description", content: "Manage individual and joint accounts, instant internal transfers, statements and cards with Veloce Bank." },
      { property: "og:title", content: "Veloce Bank | Digital Account Management" },
      { property: "og:description", content: "Individual and joint accounts, instant transfers, statements and cards." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const features = [
  { icon: Users, title: "Individual & joint accounts", text: "Open a personal account instantly, or invite a co-owner to share one." },
  { icon: ArrowLeftRight, title: "Instant internal transfers", text: "Send funds to any Veloce account number, verified before you confirm." },
  { icon: FileText, title: "Statements on demand", text: "Searchable history and downloadable monthly PDF statements." },
  { icon: CreditCard, title: "Premium cards", text: "Standard, Premium, Gold and Joint designs you can lock and unlock." },
];

function Index() {
  const { data: me } = useQuery(meQuery);
  return (
    <div className="min-h-screen bg-background">
      <header className="bg-gradient-navy">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <Logo light />
          <div className="flex gap-2">
            {me ? <Button asChild variant="gold"><Link to="/dashboard">My dashboard</Link></Button> : <>
              <Button asChild variant="ghost" className="text-navy-foreground hover:bg-sidebar-accent hover:text-navy-foreground"><Link to="/auth">Sign in</Link></Button>
              <Button asChild variant="gold"><Link to="/auth" search={{ mode: "signup" }}>Open an account</Link></Button>
            </>}
          </div>
        </div>
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-20 pt-10 md:grid-cols-2">
          <div className="animate-rise">
            <p className="text-xs font-semibold uppercase tracking-[0.35em] text-gold">Digital account management</p>
            <h1 className="mt-4 text-5xl font-semibold leading-[1.05] text-navy-foreground md:text-6xl">
              Veloce Bank
            </h1>
            <p className="mt-5 max-w-md text-navy-foreground/75">
              Elegant control of your accounts: shared ownership, instant transfers and statements in one refined dashboard.
            </p>
            <div className="mt-8 flex gap-3">
              <Button asChild variant="gold" size="lg"><Link to="/auth" search={{ mode: "signup" }}>Get started <ArrowRight /></Link></Button>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-sm animate-rise">
            <div className="absolute -left-8 top-10 w-full rotate-[-8deg] opacity-70"><VirtualCard tier="premium" name="A. MORGAN" masked="VLC •••• 2041" expires="09/30" status="active" /></div>
            <div className="relative rotate-[4deg]"><VirtualCard tier="gold" name="A. MORGAN" masked="VLC •••• 7788" expires="09/30" status="active" /></div>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-16">
        <div className="grid gap-6 md:grid-cols-4">
          {features.map((f) => (
            <div key={f.title} className="rounded-xl border bg-card p-6 shadow-sm transition hover:shadow-elegant">
              <f.icon className="h-6 w-6 text-gold" />
              <h3 className="mt-4 text-xl font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </div>
        <div className="mt-12 flex items-center gap-3 text-sm text-muted-foreground"><ShieldCheck className="h-5 w-5 text-gold" /> Email verification, two-factor protection for administrators, and a full audit trail.</div>
      </main>
      <footer className="border-t py-8 text-center text-xs text-muted-foreground">© {new Date().getFullYear()} Veloce Bank</footer>
    </div>
  );
}
