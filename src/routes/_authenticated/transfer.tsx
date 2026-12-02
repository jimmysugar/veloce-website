import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { accountsQuery, meQuery } from "@/lib/data";
import { errMsg, fmtUsd, newKey } from "@/lib/format";
import { PageHeader, meta } from "@/components/veloce/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/transfer")({
  head: () => meta("Transfer", "Send funds to another Veloce account."),
  component: Transfer,
});

function Transfer() {
  const qc = useQueryClient();
  const { data: accounts = [] } = useQuery(accountsQuery);
  const { data: me } = useQuery(meQuery);
  const { data: requests = [] } = useQuery({ queryKey: ["transfer-requests"], queryFn: async () => {
    const { data, error } = await supabase.from("transfer_requests").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  } });
  async function respond(id: string, approve: boolean) {
    const { error } = await supabase.rpc("respond_transfer_request", { _request: id, _approve: approve });
    if (error) { toast.error(errMsg(error)); return; }
    toast.success(approve ? "Transfer completed" : "Transfer rejected"); qc.invalidateQueries();
  }
  const active = accounts.filter((a) => a.status === "active" && a.account_owners.some((o) => o.user_id === me?.user.id && o.can_transfer));
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [recipient, setRecipient] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [desc, setDesc] = useState("");
  const [step, setStep] = useState<"form" | "review" | "done">("form");
  const [ref, setRef] = useState("");
  const [busy, setBusy] = useState(false);
  const key = useRef(newKey());
  const src = active.find((a) => a.id === from);

  async function verify() {
    setRecipient(null);
    if (!/^\d{12}$/.test(to.trim())) return void toast.error("Enter a 12-digit Veloce account number");
    const { data, error } = await supabase.rpc("lookup_recipient", { _account_number: to });
    if (error) return void toast.error(errMsg(error));
    if (!data?.length) return void toast.error("No active Veloce account with that number");
    const match = data[0];
    if (!match) return;
    setRecipient(`${match.display_name} — ${match.nickname}`);
  }
  function review() {
    const n = Number(amount);
    if (!src) return void toast.error("Choose a source account");
    if (!recipient) return void toast.error("Verify the recipient first");
    if (!(n > 0)) return void toast.error("Enter an amount");
    if (n > Number(src.balance)) return void toast.error("Insufficient balance");
    setStep("review");
  }
  async function confirm() {
    setBusy(true);
    const { data, error } = await supabase.rpc("transfer_credits", { _from: from, _to_number: to.trim(), _amount: Number(amount), _description: desc, _idempotency_key: key.current });
    setBusy(false);
    if (error) { toast.error(errMsg(error)); setStep("form"); return; }
    setRef(data as string); setStep("done"); // Send emails after successful transfer
try {
  const { data: { user } } = await supabase.auth.getUser()

  const { data: senderProfile } = await supabase
    .from("profiles")
    .select("email, full_name")
    .eq("id", user.id)
    .single()

  const { data: recipientAccount } = await supabase
    .from("accounts")
    .select(`
      id,
      account_owners!inner (
        user_id,
        confirmed,
        profiles (email, full_name)
      )
    `)
    .eq("account_number", to.trim())
    .eq("account_owners.confirmed", true)
    .single()

  // Email to recipient(s)
  if (recipientAccount?.account_owners) {
    for (const owner of recipientAccount.account_owners) {
      if (owner.profiles?.email) {
        await supabase.functions.invoke("send-transfer-email", {
          body: {
            to: owner.profiles.email,
            subject: "You received a transfer",
            html: `<p>Hi ${owner.profiles.full_name || "there"},</p><p>You received <strong>$${amount}</strong> from ${senderProfile?.full_name || "someone"}.</p><p>Reference: ${data}</p>`,
          },
        })
      }
    }
  }

  // Email to sender
  if (senderProfile?.email) {
    await supabase.functions.invoke("send-transfer-email", {
      body: {
        to: senderProfile.email,
        subject: "Transfer sent",
        html: `<p>Hi ${senderProfile.full_name},</p><p>You sent <strong>$${amount}</strong>.</p><p>Reference: ${data}</p>`,
      },
    })
  }
} catch (e) {
  console.error("Email failed:", e)
}
    qc.invalidateQueries();
  }
  function reset() { setStep("form"); setTo(""); setRecipient(null); setAmount(""); setDesc(""); key.current = newKey(); }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <PageHeader title="Transfer credits" subtitle="Instant internal transfers between Veloce accounts." />
      <div className="rounded-2xl border bg-card p-6 shadow-elegant">
        {step === "form" && (
          <div className="space-y-4">
            <div className="space-y-1.5"><Label>From account</Label>
              <Select value={from} onValueChange={setFrom}><SelectTrigger><SelectValue placeholder="Select account" /></SelectTrigger>
                <SelectContent>{active.map((a) => <SelectItem key={a.id} value={a.id}>{a.nickname} ·{a.account_number.slice(-4)} — {fmtUsd(a.balance)}</SelectItem>)}</SelectContent></Select>
            </div>
            <div className="space-y-1.5"><Label>Recipient account number</Label>
              <div className="flex gap-2"><Input inputMode="numeric" value={to} onChange={(e) => { setTo(e.target.value); setRecipient(null); }} placeholder="7104XXXXXXXX" /><Button variant="outline" onClick={verify}>Verify</Button></div>
              {recipient && <p className="flex items-center gap-1 text-sm text-success"><CheckCircle2 className="h-4 w-4" /> {recipient}</p>}
            </div>
            <div className="space-y-1.5"><Label>Amount</Label><Input type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Description (optional)</Label><Input maxLength={280} value={desc} onChange={(e) => setDesc(e.target.value)} /></div>
            <Button variant="navy" className="w-full" onClick={review}>Review transfer</Button>
          </div>
        )}
        {step === "review" && src && (
          <div className="space-y-4">
            <h2 className="text-2xl font-semibold">Review</h2>
            <dl className="space-y-2 text-sm">
              <Row k="From" v={`${src.nickname} · ${src.account_number}`} />
              <Row k="To" v={`${recipient} · ${to}`} />
              <Row k="Amount" v={fmtUsd(amount)} />
              <Row k="Description" v={desc || "—"} />
              <Row k="Balance after" v={fmtUsd(Number(src.balance) - Number(amount))} />
            </dl>
            <div className="flex gap-2"><Button variant="outline" className="flex-1" onClick={() => setStep("form")}>Back</Button><Button variant="gold" className="flex-1" disabled={busy} onClick={confirm}>{busy ? "Processing…" : "Confirm transfer"}</Button></div>
          </div>
        )}
        {step === "done" && (
          <div className="space-y-3 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-success" />
            <h2 className="text-3xl font-semibold">{ref.startsWith("PENDING:") ? "Awaiting co-owner approval" : "Transfer complete"}</h2>
            <p className="text-sm text-muted-foreground">{fmtUsd(amount)} {ref.startsWith("PENDING:") ? "requested for" : "sent to"} {recipient}.</p>
            <p className="font-mono text-sm">Reference {ref}</p>
            <Button variant="navy" onClick={reset}>New transfer</Button>
          </div>
        )}
      </div>
      {requests.length > 0 && <section className="space-y-3">
        <h2 className="text-2xl font-semibold">Joint transfer requests</h2>
        {requests.map((r) => <div key={r.id} className="rounded-lg border bg-card p-4 text-sm">
          <p className="font-semibold">{fmtUsd(r.amount)} → {r.to_number}</p>
          <p className="text-muted-foreground">{r.description} · {r.status}</p>
          {r.status === "pending" && r.requested_by !== me?.user.id && <div className="mt-2 flex gap-2">
            <Button variant="gold" onClick={() => respond(r.id,true)}>Approve transfer</Button>
            <Button variant="outline" onClick={() => respond(r.id,false)}>Reject</Button>
          </div>}
        </div>)}
      </section>}
    </div>
  );
}
function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between gap-4 border-b pb-2"><dt className="text-muted-foreground">{k}</dt><dd className="text-right font-medium">{v}</dd></div>;
}
