import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { txQuery } from "@/lib/data";
import { fmtDate, fmtUsd, txLabel } from "@/lib/format";
import { downloadCsv } from "@/lib/statement";
import { PageHeader, meta } from "@/components/veloce/PageHeader";
import { TxTable, type Tx } from "@/components/veloce/TxTable";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/transactions")({
  head: () => meta("Transactions", "Search and download your Veloce transaction history."),
  component: Transactions,
});

function Transactions() {
  const { data = [] } = useQuery(txQuery());
  const [q, setQ] = useState(""); const [fromD, setFromD] = useState(""); const [toD, setToD] = useState("");
  const [sel, setSel] = useState<Tx | null>(null);
  const rows = useMemo(() => data.filter((t) => {
    const s = `${t.reference} ${t.description ?? ""} ${t.counterparty_name ?? ""} ${txLabel[t.tx_type]}`.toLowerCase();
    if (q && !s.includes(q.toLowerCase())) return false;
    if (fromD && t.created_at < fromD) return false;
    if (toD && t.created_at > toD + "T23:59:59") return false;
    return true;
  }), [data, q, fromD, toD]);
  return (
    <div>
      <PageHeader title="Transaction history" subtitle="Search, filter and download your activity.">
        <Button variant="outline" onClick={() => downloadCsv(rows, "veloce-transactions.csv")}><Download /> Download CSV</Button>
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-3">
        <Input className="max-w-xs" placeholder="Search reference, name, description" value={q} onChange={(e) => setQ(e.target.value)} />
        <Input type="date" className="w-auto" value={fromD} onChange={(e) => setFromD(e.target.value)} />
        <Input type="date" className="w-auto" value={toD} onChange={(e) => setToD(e.target.value)} />
      </div>
      <TxTable rows={rows} onSelect={setSel} />
      <Dialog open={!!sel} onOpenChange={(o) => !o && setSel(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle className="font-display text-2xl">Transaction receipt</DialogTitle></DialogHeader>
          {sel && (
            <dl className="space-y-2 text-sm">
              {[["Reference", sel.reference], ["Date", fmtDate(sel.created_at)], ["Type", txLabel[sel.tx_type] ?? sel.tx_type], ["Account", sel.accounts ? `${sel.accounts.nickname} · ${sel.accounts.account_number}` : ""], ["Counterparty", `${sel.counterparty_name ?? "—"} ${sel.counterparty_account ?? ""}`], ["Description", sel.description || "—"], ["Amount", fmtUsd(sel.amount)], ["Status", sel.status]].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b pb-2"><dt className="text-muted-foreground">{k}</dt><dd className="text-right font-medium">{v}</dd></div>
              ))}
              
            </dl>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
