import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Download, ShieldCheck, LayoutDashboard, Users, Landmark, Coins, ArrowLeftRight, CreditCard, LifeBuoy, ScrollText, Clock } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { meQuery } from "@/lib/data";
import { errMsg, fmtDate, fmtUsd, newKey, txLabel } from "@/lib/format";
import { meta } from "@/components/veloce/PageHeader";
import { MfaPanel, useAal } from "@/components/veloce/MfaPanel";
import { VirtualCard } from "@/components/veloce/VirtualCard";
import { SupportConversation } from "@/components/veloce/SupportConversation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => meta("Administrator portal", "Veloce Bank administration: accounts, credit management, cards and audit."),
  component: Admin,
});

function Admin() {
  const qc = useQueryClient();
  const { data: me } = useQuery(meQuery);
  const { aal, refresh } = useAal();
  const { data: adminExists } = useQuery({ queryKey: ["admin-exists"], queryFn: async () => (await supabase.rpc("admin_exists")).data ?? true });
  const { data: canClaim } = useQuery({ queryKey: ["can-claim-admin"], queryFn: async () => (await supabase.rpc("can_claim_admin")).data ?? false });
  const mfaOk = aal?.current === "aal2";
  const onMfa = () => { refresh(); qc.invalidateQueries(); };

  async function claim() {
    const { error } = await supabase.rpc("claim_first_admin");
    if (error) return void toast.error(errMsg(error));
    toast.success("You are now the platform administrator"); qc.invalidateQueries();
  }

  if (!me?.isAdmin) {
    return (
      <div className="mx-auto max-w-lg space-y-4 rounded-2xl border bg-card p-8 shadow-elegant">
        <ShieldCheck className="h-8 w-8 text-gold" />
        <h1 className="text-3xl font-semibold">Administrator portal</h1>
        {adminExists ? <p className="text-sm text-muted-foreground">Your account does not have administrator access.</p> : (
          <>
            <p className="text-sm text-muted-foreground">No administrator exists yet. The configured platform owner must verify their email and two-factor authentication before claiming access.</p>
            <MfaPanel onVerified={onMfa} />
            <Button variant="gold" disabled={!mfaOk || !canClaim} onClick={claim}>Claim administrator access</Button>
          </>
        )}
      </div>
    );
  }
  if (!mfaOk) {
    return (
      <div className="mx-auto max-w-lg space-y-4 rounded-2xl border bg-card p-8 shadow-elegant">
        <h1 className="text-3xl font-semibold">Verify two-factor authentication</h1>
        <p className="text-sm text-muted-foreground">Administrator access requires a verified authenticator code for this session.</p>
        <MfaPanel onVerified={onMfa} />
      </div>
    );
  }
  return <Portal name={me?.profile?.full_name} />;
}

const SECTIONS: { id: string; label: string; icon: LucideIcon; hint: string }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard, hint: "Platform health at a glance" },
  { id: "customers", label: "Customers", icon: Users, hint: "Profiles and contact details" },
  { id: "accounts", label: "Accounts", icon: Landmark, hint: "Approve, suspend and reactivate" },
  { id: "credits", label: "Credit Management", icon: Coins, hint: "Allocate or deduct balances" },
  { id: "transfers", label: "Transfers", icon: ArrowLeftRight, hint: "Every outgoing transfer" },
  { id: "cards", label: "Cards", icon: CreditCard, hint: "Card requests and status" },
  { id: "verifications", label: "Verifications", icon: ShieldCheck, hint: "Identity documents awaiting review" },
  { id: "support", label: "Support", icon: LifeBuoy, hint: "Customer requests" },
  { id: "audit", label: "Audit log", icon: ScrollText, hint: "Every administrator action" },
];

function Portal({ name }: { name?: string | null | undefined }) {
  const [tab, setTab] = useState("overview");
  const cur = SECTIONS.find((x) => x.id === tab) ?? SECTIONS[0]!;
  return (
    <Tabs value={tab} onValueChange={setTab} orientation="vertical" className="grid gap-6 lg:grid-cols-[240px_1fr]">
      <aside className="rounded-2xl bg-sidebar p-4 text-sidebar-foreground shadow-elegant lg:sticky lg:top-6 lg:self-start">
        <div className="mb-4 flex items-center gap-2 border-b border-sidebar-border px-2 pb-4">
          <ShieldCheck className="h-5 w-5 text-sidebar-primary" />
          <div><div className="font-display text-lg font-semibold leading-none">Veloce Admin</div><div className="mt-1 text-[11px] uppercase tracking-widest text-sidebar-foreground/60">Secured · 2FA verified</div></div>
        </div>
        <TabsList className="flex h-auto w-full flex-row flex-wrap justify-start gap-1 bg-transparent p-0 lg:flex-col lg:items-stretch">
          {SECTIONS.map(({ id, label, icon: Icon }) => (
            <TabsTrigger key={id} value={id} className="justify-start gap-3 rounded-lg px-3 py-2 text-sidebar-foreground/80 hover:bg-sidebar-accent data-[state=active]:bg-sidebar-primary data-[state=active]:text-sidebar-primary-foreground data-[state=active]:shadow-gold">
              <Icon className="h-4 w-4" />{label}
            </TabsTrigger>
          ))}
        </TabsList>
      </aside>
      <section className="min-w-0 space-y-6">
        <header className="relative overflow-hidden rounded-2xl bg-gradient-navy p-6 text-navy-foreground shadow-elegant">
          <div className="absolute inset-x-0 bottom-0 h-1 bg-gradient-gold" />
          <div className="text-xs uppercase tracking-[0.25em] text-gold">Administrator portal</div>
          <h1 className="mt-2 font-display text-3xl font-semibold md:text-4xl">{cur.label}</h1>
          <p className="mt-1 text-sm text-navy-foreground/70">{cur.hint}{name ? ` · Signed in as ${name}` : ""} · Every action is recorded in the audit log.</p>
        </header>
        <TabsContent value="overview" className="mt-0"><Overview go={setTab} /></TabsContent>
        <TabsContent value="customers" className="mt-0"><Customers /></TabsContent>
        <TabsContent value="accounts" className="mt-0"><AccountsAdmin /></TabsContent>
        <TabsContent value="credits" className="mt-0"><Credits /></TabsContent>
        <TabsContent value="transfers" className="mt-0"><Transfers /></TabsContent>
        <TabsContent value="cards" className="mt-0"><CardsAdmin /></TabsContent>
        <TabsContent value="verifications" className="mt-0"><VerificationsAdmin /></TabsContent>
        <TabsContent value="support" className="mt-0"><SupportAdmin /></TabsContent>
        <TabsContent value="audit" className="mt-0"><Audit /></TabsContent>
      </section>
    </Tabs>
  );
}

const useAdminAccounts = () => useQuery({ queryKey: ["admin", "accounts"], queryFn: async () => {
  const { data, error } = await supabase.from("accounts").select("*, account_owners(user_id, is_primary, profiles(full_name,email,customer_id))").order("created_at", { ascending: false });
  if (error) throw error; return data;
} });
const useAdminTx = () => useQuery({ queryKey: ["admin", "tx"], queryFn: async () => {
  const { data, error } = await supabase.from("transactions").select("*, accounts(account_number,nickname)").order("created_at", { ascending: false }).limit(1000);
  if (error) throw error; return data;
} });

function Stat({ k, v, icon: Icon, accent }: { k: string; v: string | number; icon: LucideIcon; accent?: boolean }) {
  return (
    <div className={`rounded-2xl border p-5 shadow-sm ${accent ? "border-gold bg-accent" : "bg-card"}`}>
      <div className="flex items-center justify-between"><span className="text-xs uppercase tracking-wider text-muted-foreground">{k}</span><Icon className="h-4 w-4 text-gold" /></div>
      <div className="mt-2 font-display text-3xl font-semibold text-primary">{v}</div>
    </div>
  );
}

function Overview({ go }: { go: (t: string) => void }) {
  const { data: accounts = [] } = useAdminAccounts();
  const { data: tx = [] } = useAdminTx();
  const { data: customers = 0 } = useQuery({ queryKey: ["admin", "custcount"], queryFn: async () => (await supabase.from("profiles").select("id", { count: "exact", head: true })).count ?? 0 });
  const issued = accounts.reduce((s, a) => s + Number(a.balance), 0);
  function report() {
    const lines = ["account_number,nickname,kind,status,balance,owners", ...accounts.map((a) => [a.account_number, a.nickname, a.kind, a.status, a.balance, a.account_owners.map((o) => o.profiles?.full_name).join(" & ")].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))];
    const el = document.createElement("a"); el.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" })); el.download = "veloce-accounts-report.csv"; el.click();
  }
  const pending = accounts.filter((a) => a.status === "pending");
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat k="Customers" v={customers} icon={Users} /><Stat k="Accounts" v={accounts.length} icon={Landmark} />
        <Stat k="Pending approvals" v={pending.length} icon={Clock} accent={pending.length > 0} /><Stat k="Total balances" v={fmtUsd(issued)} icon={Coins} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border bg-card p-5">
          <div className="flex items-center justify-between"><h3 className="font-display text-xl font-semibold">Awaiting approval</h3><Button size="sm" variant="ghost" onClick={() => go("accounts")}>View all</Button></div>
          <div className="mt-3 space-y-2 text-sm">{pending.slice(0, 5).map((a) => (
            <div key={a.id} className="flex justify-between border-b pb-2"><div><div className="font-medium">{a.nickname}</div><div className="font-mono text-xs text-muted-foreground">{a.account_number}</div></div><Badge variant="secondary">pending</Badge></div>
          ))}{!pending.length && <p className="text-muted-foreground">Nothing waiting — all accounts are reviewed.</p>}</div>
        </div>
        <div className="rounded-2xl border bg-card p-5">
          <div className="flex items-center justify-between"><h3 className="font-display text-xl font-semibold">Recent activity</h3><span className="text-xs text-muted-foreground">{tx.length} transactions</span></div>
          <div className="mt-3 space-y-2 text-sm">{tx.slice(0, 5).map((t) => (
            <div key={t.id} className="flex justify-between border-b pb-2"><div><div className="font-medium">{txLabel[t.tx_type as keyof typeof txLabel] ?? t.tx_type}</div><div className="text-xs text-muted-foreground">{t.accounts?.account_number} · {fmtDate(t.created_at)}</div></div><div className={Number(t.amount) < 0 ? "text-destructive" : "text-primary"}>{fmtUsd(t.amount)}</div></div>
          ))}{!tx.length && <p className="text-muted-foreground">No transactions yet.</p>}</div>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="gold" onClick={() => go("credits")}><Coins /> Allocate funds</Button>
        <Button variant="outline" onClick={report}><Download /> Download accounts report</Button>
      </div>
    </div>
  );
}

function Customers() {
  const [q, setQ] = useState("");
  const { data = [] } = useQuery({ queryKey: ["admin", "customers"], queryFn: async () => (await supabase.from("profiles").select("*").order("created_at", { ascending: false })).data ?? [] });
  const rows = data.filter((c) => `${c.full_name} ${c.email} ${c.customer_id}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="space-y-3">
      <Input className="max-w-sm" placeholder="Search customers" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="overflow-x-auto rounded-xl border bg-card"><table className="w-full text-sm"><thead className="bg-muted text-left text-xs uppercase text-muted-foreground"><tr><th className="p-3">Customer ID</th><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Phone</th><th className="p-3">Joined</th></tr></thead>
        <tbody>{rows.map((c) => <tr key={c.id} className="border-t"><td className="p-3 font-mono text-xs">{c.customer_id}</td><td className="p-3">{c.full_name}</td><td className="p-3">{c.email}</td><td className="p-3">{c.phone}</td><td className="p-3">{fmtDate(c.created_at)}</td></tr>)}</tbody></table></div>
    </div>
  );
}

function AccountsAdmin() {
  const qc = useQueryClient();
  const { data = [] } = useAdminAccounts();
  async function setStatus(id: string, status: "active" | "suspended" | "closed") {
    const { error } = await supabase.rpc("admin_set_account_status", { _account: id, _status: status });
    if (error) return void toast.error(errMsg(error));
    toast.success(`Account ${status}`); qc.invalidateQueries({ queryKey: ["admin"] });
  }
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {data.map((a) => (
        <div key={a.id} className="rounded-xl border bg-card p-4">
          <div className="flex justify-between"><span className="font-semibold">{a.nickname}</span><Badge variant={a.status === "active" ? "default" : "secondary"}>{a.status}</Badge></div>
          <div className="font-mono text-xs text-muted-foreground">{a.account_number} · {a.kind} · {fmtUsd(a.balance)}</div>
          <div className="mt-2 text-sm">{a.account_owners.map((o) => `${o.profiles?.full_name} (${o.profiles?.customer_id})`).join(", ")}</div>
          <div className="mt-3 flex gap-2">
            {a.status !== "active" && a.status !== "closed" && <Button size="sm" variant="navy" onClick={() => setStatus(a.id, "active")}>{a.status === "pending" ? "Approve" : "Reactivate"}</Button>}
            {a.status === "active" && <Button size="sm" variant="destructive" onClick={() => setStatus(a.id, "suspended")}>Suspend</Button>}
          </div>
        </div>
      ))}
    </div>
  );
}

function Credits() {
  const qc = useQueryClient();
  const { data: accounts = [] } = useAdminAccounts();
  const [q, setQ] = useState(""); const [sel, setSel] = useState<string>("");
  const [dir, setDir] = useState<"credit" | "deduct">("credit");
  const [amount, setAmount] = useState(""); const [reason, setReason] = useState("");
  const [review, setReview] = useState(false); const [busy, setBusy] = useState(false);
  const key = useRef(newKey());
  const { data: history = [] } = useQuery({ queryKey: ["admin", "adjustments"], queryFn: async () => (await supabase.from("credit_adjustments").select("*, accounts(account_number,nickname)").order("created_at", { ascending: false }).limit(50)).data ?? [] });
  const matches = useMemo(() => q.length < 2 ? [] : accounts.filter((a) => `${a.account_number} ${a.nickname} ${a.account_owners.map((o) => `${o.profiles?.full_name} ${o.profiles?.email} ${o.profiles?.customer_id}`).join(" ")}`.toLowerCase().includes(q.toLowerCase())), [q, accounts]);
  const acc = accounts.find((a) => a.id === sel);
  const signed = (dir === "credit" ? 1 : -1) * Number(amount);
  async function confirm() {
    setBusy(true);
    const { data, error } = await supabase.rpc("admin_adjust_credits", { _account: sel, _amount: signed, _reason: reason, _idempotency_key: key.current });
    setBusy(false);
    if (error) { setReview(false); return void toast.error(errMsg(error)); }
    key.current = newKey();
    toast.success(`Adjustment ${data} recorded`);
    setReview(false); setAmount(""); setReason(""); qc.invalidateQueries();
  }
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4 rounded-xl border bg-card p-5">
        <h2 className="text-2xl font-semibold">Credit Management</h2>
        <div className="space-y-1.5"><Label>1. Search customer or account</Label><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email, customer ID or account number" /></div>
        {matches.length > 0 && <div className="max-h-48 space-y-1 overflow-auto">{matches.map((a) => (
          <button key={a.id} onClick={() => { setSel(a.id); setReview(false); }} className={`w-full rounded-lg border p-2 text-left text-sm ${sel === a.id ? "border-gold bg-accent" : ""}`}>
            <div className="font-medium">{a.account_owners.map((o) => o.profiles?.full_name).join(" & ")} — {a.nickname}</div>
            <div className="font-mono text-xs text-muted-foreground">{a.account_number} · {a.status} · {fmtUsd(a.balance)}</div>
          </button>))}</div>}
        {acc && !review && (
          <div className="space-y-3 border-t pt-4">
            <p className="text-sm">Selected: <strong>{acc.nickname}</strong> · {acc.account_number} · balance {fmtUsd(acc.balance)}</p>
            <div className="flex rounded-lg border p-1">{(["credit", "deduct"] as const).map((d) => <button key={d} onClick={() => setDir(d)} className={`flex-1 rounded-md py-1.5 text-sm ${dir === d ? "bg-primary text-primary-foreground" : ""}`}>{d === "credit" ? "Allocate credits" : "Authorized deduction"}</button>)}</div>
            <Input type="number" min="0.01" step="0.01" placeholder="Amount" value={amount} onChange={(e) => setAmount(e.target.value)} />
            <Input placeholder="Reason for adjustment" value={reason} onChange={(e) => setReason(e.target.value)} />
            <Button variant="navy" disabled={!(Number(amount) > 0) || reason.trim().length < 3} onClick={() => setReview(true)}>Review adjustment</Button>
          </div>
        )}
        {acc && review && (
          <div className="space-y-3 rounded-lg border border-gold bg-accent p-4 text-sm">
            <p><strong>{dir === "credit" ? "Allocate" : "Deduct"} {fmtUsd(amount)}</strong> {dir === "credit" ? "to" : "from"} {acc.account_number}</p>
            <p>Reason: {reason}</p>
            <p>New balance: {fmtUsd(Number(acc.balance) + signed)}</p>
            <div className="flex gap-2"><Button variant="outline" onClick={() => setReview(false)}>Back</Button><Button variant="gold" disabled={busy} onClick={confirm}>Confirm adjustment</Button></div>
          </div>
        )}
      </div>
      <div className="rounded-xl border bg-card p-5">
        <h3 className="text-xl font-semibold">Recent adjustments</h3>
        <div className="mt-3 space-y-2 text-sm">{history.map((h) => (
          <div key={h.id} className="flex justify-between border-b pb-2"><div><div className="font-mono text-xs">{h.reference}</div><div className="text-muted-foreground">{h.accounts?.account_number} · {h.reason}</div></div><div className={Number(h.amount) < 0 ? "text-destructive" : "text-success"}>{fmtUsd(h.amount)}</div></div>
        ))}</div>
      </div>
    </div>
  );
}

function Transfers() {
  const { data = [] } = useAdminTx();
  const rows = data.filter((t) => t.tx_type === "transfer_out");
  return (
    <div className="overflow-x-auto rounded-xl border bg-card"><table className="w-full text-sm"><thead className="bg-muted text-left text-xs uppercase text-muted-foreground"><tr><th className="p-3">Date</th><th className="p-3">Reference</th><th className="p-3">From</th><th className="p-3">To</th><th className="p-3 text-right">Amount</th><th className="p-3">Description</th></tr></thead>
      <tbody>{rows.map((t) => <tr key={t.id} className="border-t"><td className="p-3">{fmtDate(t.created_at)}</td><td className="p-3 font-mono text-xs">{t.reference}</td><td className="p-3">{t.accounts?.account_number}</td><td className="p-3">{t.counterparty_name} · {t.counterparty_account}</td><td className="p-3 text-right">{fmtUsd(Math.abs(Number(t.amount)))}</td><td className="p-3 text-muted-foreground">{t.description}</td></tr>)}</tbody></table>
      {!rows.length && <p className="p-6 text-center text-sm text-muted-foreground">No transfers yet. Full ledger types: {Object.values(txLabel).join(", ")}.</p>}
    </div>
  );
}

function CardsAdmin() {
  const qc = useQueryClient();
  const { data = [] } = useQuery({ queryKey: ["admin", "cards"], queryFn: async () => (await supabase.from("virtual_cards").select("*, accounts(account_number)").order("created_at", { ascending: false })).data ?? [] });
  async function set(id: string, status: "active" | "rejected" | "replaced") {
    const { error } = await supabase.rpc("admin_set_card_status", { _card: id, _status: status });
    if (error) return void toast.error(errMsg(error));
    qc.invalidateQueries({ queryKey: ["admin", "cards"] });
  }
  return (
    <div className="grid gap-6 md:grid-cols-3">{data.map((c) => (
      <div key={c.id} className="space-y-2"><VirtualCard tier={c.tier} name={c.cardholder_name} masked={c.masked_identifier} expires={c.expires} status={c.status} />
        <div className="flex gap-2">{c.status === "requested" && <><Button size="sm" variant="navy" onClick={() => set(c.id, "active")}>Approve</Button><Button size="sm" variant="outline" onClick={() => set(c.id, "rejected")}>Reject</Button></>}
          {(c.status === "active" || c.status === "locked") && <Button size="sm" variant="outline" onClick={() => set(c.id, "replaced")}>Mark replaced</Button>}</div></div>
    ))}{!data.length && <p className="text-sm text-muted-foreground">No card requests.</p>}</div>
  );
}

function VerificationsAdmin() {
  const qc = useQueryClient();
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const { data = [] } = useQuery({
    queryKey: ["admin", "verifications"],
    queryFn: async () => {
      const { data, error } = await supabase.from("verification_requests").select("*, profiles(full_name,email,customer_id)").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  async function viewDoc(path: string) {
    const { data, error } = await supabase.storage.from("id-documents").createSignedUrl(path, 300);
    if (error || !data?.signedUrl) return void toast.error("Could not open document");
    window.open(data.signedUrl, "_blank", "noopener");
  }
  async function review(id: string, status: "approved" | "rejected") {
    const { error } = await supabase.rpc("admin_set_verification_status", { _id: id, _status: status, _reason: reasons[id] ?? "" });
    if (error) return void toast.error(errMsg(error));
    toast.success(`Verification ${status}`); qc.invalidateQueries({ queryKey: ["admin", "verifications"] });
  }
  return (
    <div className="space-y-3">
      {data.map((v) => (
        <div key={v.id} className="rounded-xl border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-semibold">{v.profiles?.full_name} <span className="font-mono text-xs text-muted-foreground">({v.profiles?.customer_id})</span></div>
              <div className="text-xs text-muted-foreground">{v.profiles?.email} · submitted {fmtDate(v.created_at)}</div>
            </div>
            <Badge variant={v.status === "approved" ? "default" : v.status === "rejected" ? "destructive" : "secondary"}>{v.status}</Badge>
          </div>
          <div className="mt-2 font-mono text-sm">SSN {v.ssn}</div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => viewDoc(v.id_front_path)}>View ID front</Button>
            <Button size="sm" variant="outline" onClick={() => viewDoc(v.id_back_path)}>View ID back</Button>
          </div>
          {v.status === "pending" && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3">
              <Input className="max-w-xs" placeholder="Rejection reason (optional)" value={reasons[v.id] ?? ""} onChange={(e) => setReasons({ ...reasons, [v.id]: e.target.value })} />
              <Button size="sm" variant="navy" onClick={() => review(v.id, "approved")}>Approve</Button>
              <Button size="sm" variant="destructive" onClick={() => review(v.id, "rejected")}>Reject</Button>
            </div>
          )}
          {v.status === "rejected" && v.rejection_reason && <p className="mt-2 text-sm text-destructive">Reason: {v.rejection_reason}</p>}
        </div>
      ))}
      {!data.length && <p className="text-sm text-muted-foreground">No verification submissions yet.</p>}
    </div>
  );
}

function SupportAdmin() {
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { data = [] } = useQuery({
    queryKey: ["admin", "support"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("support_requests")
        .select("*, profiles(full_name,email), support_messages(*)")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const selected = data.find((request) => request.id === selectedId) ?? data[0];

  async function resolve(id: string) {
    const { error } = await supabase.rpc("admin_resolve_support", { _id: id });
    if (error) return void toast.error(errMsg(error));
    toast.success("Request marked resolved");
    qc.invalidateQueries({ queryKey: ["admin", "support"] });
  }

  if (!data.length) return <p className="text-sm text-muted-foreground">No support requests.</p>;
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[280px_1fr]">
      <div className="space-y-2">
        {data.map((request) => (
          <button
            key={request.id}
            onClick={() => setSelectedId(request.id)}
            className={`w-full rounded-xl border p-3 text-left transition-colors ${selected?.id === request.id ? "border-gold bg-accent" : "bg-card hover:bg-accent/50"}`}
          >
            <div className="flex items-start justify-between gap-2">
              <span className="font-semibold">{request.subject}</span>
              <Badge variant={request.status === "resolved" ? "secondary" : "default"}>{request.status}</Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{request.profiles?.full_name} · {fmtDate(request.updated_at)}</p>
            <p className="mt-1 text-xs text-muted-foreground">{request.support_messages.length} {request.support_messages.length === 1 ? "reply" : "replies"}</p>
          </button>
        ))}
      </div>
      {selected && (
        <section className="rounded-xl border bg-card p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">{selected.subject}</h2>
              <p className="text-xs text-muted-foreground">{selected.profiles?.full_name} · {selected.profiles?.email}</p>
            </div>
            {selected.status === "open" && <Button size="sm" variant="outline" onClick={() => resolve(selected.id)}>Mark resolved</Button>}
          </div>
          <SupportConversation
            requestId={selected.id}
            customerId={selected.user_id}
            customerName={selected.profiles?.full_name ?? "Customer"}
            initialMessage={selected.message}
            createdAt={selected.created_at}
            messages={selected.support_messages}
            viewer="admin"
          />
        </section>
      )}
    </div>
  );
}

function Audit() {
  const { data = [] } = useQuery({ queryKey: ["admin", "audit"], queryFn: async () => (await supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(300)).data ?? [] });
  return (
    <div className="overflow-x-auto rounded-xl border bg-card"><table className="w-full text-sm"><thead className="bg-muted text-left text-xs uppercase text-muted-foreground"><tr><th className="p-3">Time</th><th className="p-3">Action</th><th className="p-3">Target</th><th className="p-3">Details</th></tr></thead>
      <tbody>{data.map((l) => <tr key={l.id} className="border-t"><td className="whitespace-nowrap p-3">{fmtDate(l.created_at)}</td><td className="p-3 font-mono text-xs">{l.action}</td><td className="p-3 font-mono text-xs">{l.target}</td><td className="p-3 font-mono text-xs text-muted-foreground">{JSON.stringify(l.details)}</td></tr>)}</tbody></table></div>
  );
}
