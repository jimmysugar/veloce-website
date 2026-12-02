export const fmt = (n: number | string | null | undefined) =>
  Number(n ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fmtUsd = (n: number | string | null | undefined) =>
  Number(n ?? 0).toLocaleString("en-US", { style: "currency", currency: "USD" });
export const fmtDate = (d: string) =>
  new Date(d).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
export const txLabel: Record<string, string> = {
  transfer_in: "Incoming transfer",
  transfer_out: "Outgoing transfer",
  credit_allocation: "Credit allocation",
  credit_deduction: "Credit deduction",
};
export const newKey = () => crypto.randomUUID();
export const errMsg = (e: unknown) =>
  e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : "Something went wrong";
