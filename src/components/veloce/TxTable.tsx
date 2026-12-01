import { Badge } from "@/components/ui/badge";
import { fmtDate, fmtUsd, txLabel } from "@/lib/format";

type Tx = { id: string; reference: string; created_at: string; tx_type: string; amount: number; counterparty_name: string | null; counterparty_account: string | null; description: string | null; status: string; accounts?: { account_number: string; nickname: string } | null };

export function TxTable({ rows, onSelect }: { rows: Tx[]; onSelect?: (t: Tx) => void }) {
  if (!rows.length) return <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">No transactions yet.</p>;
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full text-sm">
        <thead className="bg-muted text-left text-xs uppercase tracking-wider text-muted-foreground">
          <tr><th className="p-3">Date</th><th className="p-3">Reference</th><th className="p-3">Type</th><th className="p-3">From</th><th className="p-3">To</th><th className="p-3">Description</th><th className="p-3 text-right">Amount</th><th className="p-3">Status</th></tr>
        </thead>
        <tbody>
          {rows.map((t) => {
            const out = Number(t.amount) < 0;
            const own = t.accounts ? `${t.accounts.nickname} ·${t.accounts.account_number.slice(-4)}` : "This account";
            const other = t.counterparty_name ? `${t.counterparty_name}${t.counterparty_account ? ` ·${t.counterparty_account.slice(-4)}` : ""}` : "—";
            return (
              <tr key={t.id} onClick={() => onSelect?.(t)} className="cursor-pointer border-t transition-colors hover:bg-muted/60">
                <td className="whitespace-nowrap p-3">{fmtDate(t.created_at)}</td>
                <td className="p-3 font-mono text-xs">{t.reference}</td>
                <td className="p-3">{txLabel[t.tx_type] ?? t.tx_type}</td>
                <td className="p-3">{out ? own : other}</td>
                <td className="p-3">{out ? other : own}</td>
                <td className="max-w-48 truncate p-3 text-muted-foreground">{t.description || "—"}</td>
                <td className={`whitespace-nowrap p-3 text-right font-semibold ${out ? "text-destructive" : "text-success"}`}>{out ? "−" : "+"}{fmtUsd(Math.abs(Number(t.amount)))}</td>
                <td className="p-3"><Badge variant="secondary">{t.status}</Badge></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
export type { Tx };
