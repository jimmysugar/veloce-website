import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { meQuery } from "@/lib/data";
import { errMsg, fmtDate } from "@/lib/format";
import { PageHeader, meta } from "@/components/veloce/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/_authenticated/verification")({
  head: () => meta("Identity Verification", "Verify your identity with Veloce Bank."),
  component: Verification,
});

const ssnOk = (v: string) => /^\d{3}-?\d{2}-?\d{4}$/.test(v.trim());

function Verification() {
  const qc = useQueryClient();
  const { data: me } = useQuery(meQuery);
  const { data: requests = [] } = useQuery({
    queryKey: ["verification"],
    queryFn: async () => {
      const { data, error } = await supabase.from("verification_requests").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const [ssn, setSsn] = useState("");
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const latest = requests[0];
  const pending = requests.some((r) => r.status === "pending");
  const approved = requests.some((r) => r.status === "approved");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!me) return;
    if (!ssnOk(ssn)) return void toast.error("Enter a valid 9-digit SSN, e.g. 123-45-6789");
    if (!front || !back) return void toast.error("Upload both the front and back of your ID");
    setBusy(true);
    try {
      const uid = me.user.id;
      const ext = (f: File) => f.name.split(".").pop() ?? "jpg";
      const frontPath = `${uid}/${crypto.randomUUID()}.${ext(front)}`;
      const backPath = `${uid}/${crypto.randomUUID()}.${ext(back)}`;
      const up1 = await supabase.storage.from("id-documents").upload(frontPath, front);
      if (up1.error) throw up1.error;
      const up2 = await supabase.storage.from("id-documents").upload(backPath, back);
      if (up2.error) throw up2.error;
      const { error } = await supabase.from("verification_requests").insert({
        user_id: uid, ssn: ssn.trim(), id_front_path: frontPath, id_back_path: backPath,
      });
      if (error) throw error;
      toast.success("Verification submitted — pending administrator review");
      setSsn(""); setFront(null); setBack(null);
      qc.invalidateQueries({ queryKey: ["verification"] });
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="Identity verification" subtitle="Verify your identity to unlock full account privileges. An administrator reviews every submission." />
      {latest && (
        <div className="rounded-xl border bg-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-semibold">Your submission</h2>
            <Badge variant={latest.status === "approved" ? "default" : latest.status === "rejected" ? "destructive" : "secondary"}>{latest.status}</Badge>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">Submitted {fmtDate(latest.created_at)}</p>
          {latest.status === "rejected" && latest.rejection_reason && (
            <p className="mt-2 text-sm text-destructive">Reason: {latest.rejection_reason}</p>
          )}
          {latest.status === "pending" && <p className="mt-2 text-sm text-muted-foreground">Your documents are awaiting administrator review.</p>}
        </div>
      )}
      {!approved && !pending && (
        <form onSubmit={submit} className="space-y-4 rounded-xl border bg-card p-5">
          <h2 className="text-2xl font-semibold">Submit your documents</h2>
          <div className="space-y-1.5">
            <Label htmlFor="ssn">Social Security number</Label>
            <Input id="ssn" required placeholder="123-45-6789" value={ssn} onChange={(e) => setSsn(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="front">ID or driver's license — front</Label>
            <Input id="front" required type="file" accept="image/*,application/pdf" onChange={(e) => setFront(e.target.files?.[0] ?? null)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="back">ID or driver's license — back</Label>
            <Input id="back" required type="file" accept="image/*,application/pdf" onChange={(e) => setBack(e.target.files?.[0] ?? null)} />
          </div>
          <p className="text-xs text-muted-foreground">Your documents are stored privately and visible only to you and the reviewing administrator.</p>
          <Button type="submit" variant="navy" disabled={busy}>{busy ? "Uploading…" : "Submit for review"}</Button>
        </form>
      )}
    </div>
  );
}
