const styles: Record<string, string> = {
  standard: "bg-gradient-navy text-navy-foreground",
  premium: "bg-gradient-premium text-navy-foreground",
  gold: "bg-gradient-gold text-gold-foreground",
  joint: "bg-gradient-joint text-navy-foreground",
};
export function VirtualCard({ tier, name, masked, expires, status }: { tier: string; name: string; masked: string; expires: string; status: string }) {
  return (
    <div className={`relative aspect-[1.586] w-full max-w-sm overflow-hidden rounded-2xl p-5 shadow-elegant transition-transform hover:-translate-y-1 ${styles[tier] ?? styles["standard"]} ${status === "locked" ? "opacity-60 grayscale" : ""}`}>
      <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full border border-current opacity-10" />
      <div className="absolute -right-4 top-6 h-40 w-40 rounded-full border border-current opacity-10" />
      <div className="flex items-start justify-between">
        <div>
          <div className="font-display text-xl font-semibold">Veloce</div>
          <div className="text-[10px] uppercase tracking-[0.3em] opacity-80">{tier} card</div>
        </div>
        <span className="rounded-full border border-current px-2 py-0.5 text-[10px] uppercase tracking-wider opacity-90">{status}</span>
      </div>
      <div className="mt-5 h-7 w-10 rounded-md bg-gradient-gold opacity-90" />
      <div className="mt-3 font-mono text-lg tracking-widest">{masked}</div>
      <div className="mt-2 flex items-end justify-between text-xs">
        <div><div className="opacity-70 text-[9px] uppercase">Cardholder</div><div className="font-semibold tracking-wide">{name}</div></div>
        <div className="text-right"><div className="opacity-70 text-[9px] uppercase">Expires</div><div className="font-semibold">{expires}</div></div>
      </div>
      <div className="absolute bottom-1.5 left-0 right-0 text-center text-[8px] uppercase tracking-widest opacity-70">Veloce Bank</div>
    </div>
  );
}
