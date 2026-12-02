import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, CreditCard, FileText, LifeBuoy, Wallet } from "lucide-react";
import { accountsQuery, meQuery, notificationsQuery, txQuery, cardsQuery } from "@/lib/data";
import { fmtDate, fmtUsd } from "@/lib/format";
import { TxTable } from "@/components/veloce/TxTable";
import { VirtualCard } from "@/components/veloce/VirtualCard";
import { meta } from "@/components/veloce/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => meta("Dashboard", "Your Veloce Bank overview: balances, transfers, cards and notifications."),
  component: Dashboard,
});

const quick = [
  { to: "/transfer", label: "Transfer Credits", icon: ArrowLeftRight },
  { to: "/accounts", label: "View Accounts", icon: Wallet },
  { to: "/cards", label: "View Cards", icon: CreditCard },
  { to: "/statements", label: "View Statements", icon: FileText },
  { to: "/support", label: "Contact Support", icon: LifeBuoy },
] as const;

function Dashboard() {
  const { data: me } = useQuery(meQuery);
  const { data: accounts = [] } = useQuery(accountsQuery);
  const { data: tx = [] } = useQuery(txQuery());
  const { data: notes = [] } = useQuery(notificationsQuery);
  const { data: cards = [] } = useQuery(cardsQuery);
  const total = accounts.filter((a) => a.status === "active").reduce((s, a) => s + Number(a.balance), 0);
  return (
    <div className="space-y-8">
      <div className="rounded-2xl bg-gradient-navy p-8 text-navy-foreground shadow-elegant">
        <p className="text-xs uppercase tracking-[0.3em] text-gold">Customer {me?.profile?.customer_id}</p>
        <h1 className="mt-2 text-4xl font-semibold">Welcome back, {me?.profile?.full_name?.split(" ")[0] || "there"}</h1>
        <p className="mt-6 text-xs uppercase tracking-widest opacity-70">Total available balance</p>
        <p className="font-display text-5xl font-semibold text-gradient-gold">{fmtUsd(total)}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {quick.map((q) => (
          <Link key={q.to} to={q.to} className="flex flex-col items-center gap-2 rounded-xl border bg-card p-4 text-center text-sm font-medium transition hover:-translate-y-0.5 hover:shadow-elegant">
            <q.icon className="h-5 w-5 text-gold" /> {q.label}
          </Link>
        ))}
      </div>
      <section>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-2xl font-semibold">Your accounts</h2><Button asChild size="sm" variant="outline"><Link to="/accounts">Manage</Link></Button></div>
        {accounts.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center">
            <p className="text-muted-foreground">You have no accounts yet.</p>
            <Button asChild variant="gold" className="mt-3"><Link to="/accounts">Open an account</Link></Button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {accounts.map((a) => (
              <div key={a.id} className="rounded-xl border bg-card p-5 shadow-sm">
                <div className="flex items-center justify-between"><span className="text-xs uppercase tracking-wider text-muted-foreground">{a.kind}</span><Badge variant={a.status === "active" ? "default" : "secondary"}>{a.status}</Badge></div>
                <div className="mt-2 font-semibold">{a.nickname}</div>
                <div className="font-mono text-xs text-muted-foreground">Acct {a.account_number} · Routing {a.routing_number}</div>
                <div className="mt-3 font-display text-3xl font-semibold text-primary">{fmtUsd(a.balance)}</div>
              </div>
            ))}
          </div>
        )}
      </section>
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between"><h2 className="text-2xl font-semibold">Recent activity</h2><Button asChild size="sm" variant="outline"><Link to="/transactions">All transactions</Link></Button></div>
          <TxTable rows={tx.slice(0, 6)} />
        </section>
        <section className="space-y-6">
          <div>
            <h2 className="mb-3 text-2xl font-semibold">Notifications</h2>
            <div className="space-y-2">
              {notes.slice(0, 4).map((n) => (
                <div key={n.id} className="rounded-lg border bg-card p-3 text-sm"><div className="font-semibold">{n.title}</div><div className="text-muted-foreground">{n.body}</div><div className="mt-1 text-xs text-muted-foreground">{fmtDate(n.created_at)}</div></div>
              ))}
            </div>
          </div>
          {cards[0] && <VirtualCard tier={cards[0].tier} name={cards[0].cardholder_name} masked={cards[0].masked_identifier} expires={cards[0].expires} status={cards[0].status} />}
        </section>
      </div>
    </div>
  );
}
