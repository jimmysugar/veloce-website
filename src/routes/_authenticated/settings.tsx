import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { meQuery } from "@/lib/data";
import { errMsg } from "@/lib/format";
import { PageHeader, meta } from "@/components/veloce/PageHeader";
import { MfaPanel } from "@/components/veloce/MfaPanel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => meta("Settings", "Manage your Veloce profile and security."),
  component: Settings,
});

function Settings() {
  const qc = useQueryClient();
  const { data: me } = useQuery(meQuery);
  const [p, setP] = useState({ full_name: "", phone: "", address: "" });
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState({ current: "", next: "" });
  useEffect(() => { if (me?.profile) setP({ full_name: me.profile.full_name, phone: me.profile.phone ?? "", address: me.profile.address ?? "" }); }, [me?.profile]);
  async function save() {
    if (!me) return;
    const { error } = await supabase.from("profiles").update(p).eq("id", me.user.id);
    if (error) return void toast.error(errMsg(error));
    toast.success("Profile saved"); qc.invalidateQueries({ queryKey: ["me"] });
  }
  async function changeEmail() {
    const { error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: `${window.location.origin}/settings` });
    if (error) return void toast.error(errMsg(error));
    toast.success("Check both inboxes to confirm the change");
  }
  async function changePw() {
    const { error } = await supabase.auth.updateUser({ password: pw.next, current_password: pw.current } as { password: string });
    if (error) return void toast.error(errMsg(error));
    toast.success("Password changed"); setPw({ current: "", next: "" });
  }
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="Settings" subtitle={`Customer ID ${me?.profile?.customer_id ?? ""}`} />
      <section className="space-y-3 rounded-xl border bg-card p-5">
        <h2 className="text-2xl font-semibold">Profile</h2>
        <div className="space-y-1.5"><Label>Full name</Label><Input value={p.full_name} onChange={(e) => setP({ ...p, full_name: e.target.value })} /></div>
        <div className="space-y-1.5"><Label>Phone</Label><Input value={p.phone} onChange={(e) => setP({ ...p, phone: e.target.value })} /></div>
        <div className="space-y-1.5"><Label>Residential address</Label><Input value={p.address} onChange={(e) => setP({ ...p, address: e.target.value })} /></div>
        <Button variant="navy" onClick={save}>Save profile</Button>
      </section>
      <section className="space-y-3 rounded-xl border bg-card p-5">
        <h2 className="text-2xl font-semibold">Email address</h2>
        <p className="text-sm text-muted-foreground">Current: {me?.user.email}</p>
        <div className="flex gap-2"><Input type="email" placeholder="New email" value={email} onChange={(e) => setEmail(e.target.value)} /><Button variant="outline" onClick={changeEmail}>Change</Button></div>
      </section>
      <section className="space-y-3 rounded-xl border bg-card p-5">
        <h2 className="text-2xl font-semibold">Password</h2>
        <Input type="password" placeholder="Current password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
        <Input type="password" minLength={8} placeholder="New password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
        <Button variant="outline" onClick={changePw}>Change password</Button>
      </section>
      <section className="space-y-3 rounded-xl border bg-card p-5">
        <h2 className="text-2xl font-semibold">Two-factor authentication</h2>
        <MfaPanel />
      </section>
    </div>
  );
}
