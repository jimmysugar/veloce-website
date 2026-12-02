import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { fmtUsd, txLabel } from "./format";

type Row = { created_at: string; reference: string; tx_type: string; amount: number; balance_after: number; counterparty_name: string | null; description: string | null };

export function summarize(rows: Row[], start: Date, end: Date) {
  const inPeriod = rows.filter((r) => { const d = new Date(r.created_at); return d >= start && d < end; }).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const before = rows.filter((r) => new Date(r.created_at) < start).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const opening = before[0] ? Number(before[0].balance_after) : 0;
  const sum = (t: string) => inPeriod.filter((r) => r.tx_type === t).reduce((s, r) => s + Number(r.amount), 0);
  const credits = sum("credit_allocation") + sum("credit_deduction");
  const incoming = sum("transfer_in");
  const outgoing = sum("transfer_out");
  return { inPeriod, opening, credits, incoming, outgoing, closing: opening + credits + incoming + outgoing };
}

export function downloadStatement(opts: { holder: string; accountNumber: string; nickname: string; start: Date; end: Date; rows: Row[] }) {
  const s = summarize(opts.rows, opts.start, opts.end);
  const doc = new jsPDF();
  doc.setFillColor(22, 33, 72); doc.rect(0, 0, 210, 34, "F");
  doc.setTextColor(214, 178, 94); doc.setFont("times", "bold"); doc.setFontSize(22); doc.text("Veloce Bank", 14, 18);
  doc.setFontSize(9); doc.setTextColor(240, 236, 226); doc.text("ACCOUNT STATEMENT", 14, 26);
  doc.setTextColor(30, 30, 30); doc.setFont("helvetica", "normal"); doc.setFontSize(10);
  const period = `${opts.start.toLocaleDateString("en-US")} – ${new Date(opts.end.getTime() - 1).toLocaleDateString("en-US")}`;
  [["Account holder", opts.holder], ["Account", `${opts.nickname} · ${opts.accountNumber}`], ["Statement period", period]].forEach(([k, v], i) => { doc.text(`${k}: ${v}`, 14, 44 + i * 6); });
  autoTable(doc, {
    startY: 64, theme: "grid", headStyles: { fillColor: [22, 33, 72] },
    head: [["Summary", "Amount"]],
    body: [["Opening balance", fmtUsd(s.opening)], ["Credit allocations / deductions", fmtUsd(s.credits)], ["Incoming transfers", fmtUsd(s.incoming)], ["Outgoing transfers", fmtUsd(s.outgoing)], ["Closing balance", fmtUsd(s.closing)]],
  });
  autoTable(doc, {
    theme: "striped", headStyles: { fillColor: [22, 33, 72] }, styles: { fontSize: 8 },
    head: [["Date", "Reference", "Type", "Counterparty", "Description", "Amount", "Balance"]],
    body: s.inPeriod.map((r) => [new Date(r.created_at).toLocaleString("en-US"), r.reference, txLabel[r.tx_type] ?? r.tx_type, r.counterparty_name ?? "", r.description ?? "", fmtUsd(r.amount), fmtUsd(r.balance_after)]),
  });
  doc.save(`veloce-statement-${opts.accountNumber}-${opts.start.toISOString().slice(0, 7)}.pdf`);
}

export function downloadCsv(rows: Row[], name: string) {
  const head = "date,reference,type,counterparty,description,amount,balance_after\n";
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const body = rows.map((r) => [r.created_at, r.reference, txLabel[r.tx_type], r.counterparty_name, r.description, r.amount, r.balance_after].map(esc).join(",")).join("\n");
  const blob = new Blob([head + body], { type: "text/csv" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click();
}
