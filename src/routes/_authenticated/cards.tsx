import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { accountsQuery, cardsQuery } from "@/lib/data";
import { errMsg } from "@/lib/format";
import { PageHeader, meta } from "@/components/veloce/PageHeader";
import { VirtualCard } from "@/components/veloce/VirtualCard";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/cards")({
  head: () => meta("Cards", "Request and manage your Veloce cards."),
  component: Cards,
});

type Tier = "standard" | "premium" | "gold" | "joint";

function Cards() {
  const qc = useQueryClient();
  const { data: cards = [] } = useQuery(cardsQuery);
  const { data: accounts = [] } = useQuery(accountsQuery);
  const active = accounts.filter((a) => a.status === "active");
  const [acc, setAcc] = useState(""); const [tier, setTier] = useState<Tier>("standard");
  async function request() {
    const { error } = await supabase.rpc("request_card", { _account: acc, _tier: tier });
    if (error) return void toast.error(errMsg(error));
    toast.success("Card requested"); qc.invalidateQueries({ queryKey: ["cards"] });
  }
  async function lock(id: string, locked: boolean) {
    const { error } = await supabase.rpc("set_card_lock", { _card: id, _locked: locked });
    if (error) return void toast.error(errMsg(error));
    qc.invalidateQueries({ queryKey: ["cards"] });
  }
  return (
    <div className="space-y-8">
      <PageHeader title="Cards" subtitle="Cards linked to your accounts." />
      <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-5">
        <Select value={acc} onValueChange={setAcc}><SelectTrigger className="w-64"><SelectValue placeholder="Linked account" /></SelectTrigger>
          <SelectContent>{active.map((a) => <SelectItem key={a.id} value={a.id}>{a.nickname} ·{a.account_number.slice(-4)}</SelectItem>)}</SelectContent></Select>
        <Select value={tier} onValueChange={(v) => setTier(v as Tier)}><SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>{["standard", "premium", "gold", "joint"].map((t) => <SelectItem key={t} value={t} className="capitalize">{t} card</SelectItem>)}</SelectContent></Select>
        <Button variant="gold" disabled={!acc} onClick={request}>Request card</Button>
      </div>
      <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <div key={c.id} className="space-y-3">
            <VirtualCard tier={c.tier} name={c.cardholder_name} masked={c.masked_identifier} expires={c.expires} status={c.status} />
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">{c.accounts?.nickname} ·{c.accounts?.account_number.slice(-4)}</span>
              {c.status === "active" && <Button size="sm" variant="outline" onClick={() => lock(c.id, true)}>Lock</Button>}
              {c.status === "locked" && <Button size="sm" variant="navy" onClick={() => lock(c.id, false)}>Unlock</Button>}
              {c.status === "requested" && <span className="text-xs text-muted-foreground">Awaiting review</span>}
            </div>
          </div>
        ))}
      </div>
      {!cards.length && <p className="text-sm text-muted-foreground">No cards yet.</p>}
    </div>
  );
}
