import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errMsg } from "@/lib/format";

export function useAal() {
  const [aal, setAal] = useState<{ current: string | null; next: string | null } | null>(null);
  const refresh = async () => {
    const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    setAal({ current: data?.currentLevel ?? null, next: data?.nextLevel ?? null });
  };
  useEffect(() => { refresh(); }, []);
  return { aal, refresh };
}

export function MfaPanel({ onVerified }: { onVerified?: () => void }) {
  const { aal, refresh } = useAal();
  const [enroll, setEnroll] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");

  async function start() {
    const { data: f } = await supabase.auth.mfa.listFactors();
    for (const x of f?.all ?? []) if (x.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: x.id });
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `Veloce ${Date.now()}` });
    if (error) return void toast.error(errMsg(error));
    setEnroll({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  }
  async function verify() {
    let factorId = enroll?.id;
    if (!factorId) {
      const { data } = await supabase.auth.mfa.listFactors();
      factorId = data?.totp.find((x) => x.status === "verified")?.id;
    }
    if (!factorId) return void toast.error("No authenticator set up");
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.trim() });
    if (error) return void toast.error(errMsg(error));
    toast.success("Two-factor verified"); setEnroll(null); setCode("");
    await refresh(); onVerified?.();
  }
  if (!aal) return null;
  if (aal.current === "aal2") return <p className="text-sm text-success">Two-factor authentication is active and verified for this session.</p>;
  const hasFactor = aal.next === "aal2";
  return (
    <div className="space-y-3">
      {!hasFactor && !enroll && <><p className="text-sm text-muted-foreground">Protect your account with an authenticator app.</p><Button variant="navy" onClick={start}>Set up authenticator</Button></>}
      {enroll && (
        <div className="space-y-2">
          <img src={enroll.qr} alt="Authenticator QR code" className="h-44 w-44 rounded-lg border bg-card p-2" />
          <p className="text-xs text-muted-foreground">Or enter key: <span className="font-mono">{enroll.secret}</span></p>
        </div>
      )}
      {(hasFactor || enroll) && (
        <div className="flex max-w-xs gap-2"><Input inputMode="numeric" placeholder="6-digit code" value={code} onChange={(e) => setCode(e.target.value)} /><Button variant="gold" onClick={verify}>Verify</Button></div>
      )}
    </div>
  );
}
