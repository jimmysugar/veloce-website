import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { FileDown } from "lucide-react";
import { accountsQuery, meQuery, txQuery } from "@/lib/data";
import { fmtUsd } from "@/lib/format";
import { downloadStatement, summarize } from "@/lib/statement";
import { PageHeader, meta } from "@/components/veloce/PageHeader";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/statements")({
  head: () => meta("Statements", "Download monthly PDF account statements."),
  component: Statements,
});

function months() {
  const now = new Date(); return Array.from({ length: 12 }, (_, i) => new Date(now.getFullYear(), now.getMonth() - i, 1));
}

function Statements() {
  const { data: me } = useQuery(meQuery);
  const { data: accounts = [] } = useQuery(accountsQuery);
  const [acc, setAcc] = useState("");
  const { data: rows = [] } = useQuery({ ...txQuery(acc), enabled: !!acc });
  const a = accounts.find((x) => x.id === acc);
  return (
    <div className="space-y-6">
      <PageHeader title="Statements" subtitle="Monthly account statements." />
      <Select value={acc} onValueChange={setAcc}><SelectTrigger className="max-w-sm"><SelectValue placeholder="Choose an account" /></SelectTrigger>
        <SelectContent>{accounts.map((x) => <SelectItem key={x.id} value={x.id}>{x.nickname} · {x.account_number}</SelectItem>)}</SelectContent></Select>
      {a && (
        <div className="overflow-hidden rounded-xl border bg-card">
          {months().map((m) => {
            const end = new Date(m.getFullYear(), m.getMonth() + 1, 1);
            const s = summarize(rows, m, end);
            return (
              <div key={m.toISOString()} className="flex flex-wrap items-center justify-between gap-3 border-b p-4 last:border-0">
                <div><div className="font-semibold">{m.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</div>
                  <div className="text-xs text-muted-foreground">Opening {fmtUsd(s.opening)} · Closing {fmtUsd(s.closing)} · {s.inPeriod.length} entries</div></div>
                <Button size="sm" variant="outline" onClick={() => downloadStatement({ holder: a.account_owners.map((o) => o.profiles?.full_name).join(" & ") || me?.profile?.full_name || "", accountNumber: a.account_number, nickname: a.nickname, start: m, end, rows })}><FileDown /> PDF</Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
