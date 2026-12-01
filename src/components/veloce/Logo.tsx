export function Logo({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg viewBox="0 0 40 40" className="h-9 w-9" aria-hidden="true">
        <defs>
          <linearGradient id="vg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--gold)" />
            <stop offset="1" stopColor="oklch(0.88 0.09 88)" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="38" height="38" rx="10" fill="var(--navy)" stroke="url(#vg)" strokeWidth="1.5" />
        <path d="M10 11 L20 30 L30 11" fill="none" stroke="url(#vg)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M15 11 L20 21" stroke="url(#vg)" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
      </svg>
      <div className="leading-none">
        <div className={`font-display text-xl font-semibold tracking-wide ${light ? "text-navy-foreground" : "text-primary"}`}>Veloce</div>
        <div className="text-[9px] font-semibold uppercase tracking-[0.35em] text-gold">Bank</div>
      </div>
    </div>
  );
}
