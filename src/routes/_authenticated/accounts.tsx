import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { accountsQuery, invitationsQuery, meQuery } from "@/lib/data";
import { errMsg, fmtUsd } from "@/lib/format";
import { PageHeader, meta } from "@/components/veloce/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/accounts")({
  head: () => meta("Accounts", "Open and manage individual and joint Veloce accounts."),
  component: Accounts,
});

function Accounts() {
  const qc = useQueryClient();
  const { data: me } = useQuery(meQuery);
  const { data: accounts = [] } = useQuery(accountsQuery);
  const { data: inv } = useQuery(invitationsQuery);
  const [nick, setNick] = useState("");
  const [kind, setKind] = useState<"individual" | "joint">("individual");
  const [emails, setEmails] = useState<Record<string, string>>({});
  const refresh = () => { qc.invalidateQueries({ queryKey: ["accounts"] }); qc.invalidateQueries({ queryKey: ["invitations"] }); qc.invalidateQueries({ queryKey: ["notifications"] }); };

  async function open() {
    const { error } = await supabase.rpc("open_account", { _kind: kind, _nickname: nick });
    if (error) return void toast.error(errMsg(error));
    toast.success(kind === "individual" ? "Account opened" : "Joint application started — invite a co-owner");
    setNick(""); refresh();
  }
  async function invite(id: string) {
    const { error } = await supabase.rpc("invite_joint_owner", { _account: id, _email: emails[id] ?? "" });
    if (error) return void toast.error(errMsg(error));
    toast.success("Invitation sent"); setEmails({ ...emails, [id]: "" }); refresh();
  }
  async function respond(id: string, accept: boolean) {
    const { error } = await supabase.rpc("respond_joint_invitation", { _invitation: id, _accept: accept });
    if (error) return void toast.error(errMsg(error));
    toast.success(accept ? "Invitation accepted — awaiting admin approval" : "Invitation declined"); refresh();
  }
  async function dual(id: string, on: boolean) {
    const { error } = await supabase.rpc("set_dual_authorization", { _account: id, _on: on });
    if (error) return void toast.error(errMsg(error));
    refresh();
  }
  const hasJoint = accounts.some((a) => a.kind === "joint" && a.status !== "closed");
  const incoming = inv?.list.filter((i) => i.invitee_id === inv.me && i.status === "pending") ?? [];

  return (
    <div className="space-y-8">
      <PageHeader title="Accounts" subtitle="Individual accounts open instantly. Joint accounts need a co-owner and administrator approval." />
      {incoming.length > 0 && (
        <div className="space-y-2">
          {incoming.map((i) => (
            <div key={i.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold bg-accent p-4">
              <p className="text-sm"><strong>{i.inviter?.full_name}</strong> invited you to join joint account <strong>{i.accounts?.nickname}</strong>.</p>
              <div className="flex gap-2"><Button size="sm" variant="navy" onClick={() => respond(i.id, true)}>Accept & confirm</Button><Button size="sm" variant="outline" onClick={() => respond(i.id, false)}>Decline</Button></div>
            </div>
          ))}
        </div>
      )}
      <div className="rounded-xl border bg-card p-5">
        <h2 className="text-2xl font-semibold">Open a new account</h2>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div className="flex rounded-lg border p-1">
            {(["individual", "joint"] as const).map((k) => (
              <button key={k} disabled={k === "joint" && hasJoint} title={k === "joint" && hasJoint ? "You already have a joint account" : undefined} onClick={() => setKind(k)} className={`rounded-md px-4 py-1.5 text-sm capitalize disabled:opacity-40 ${kind === k ? "bg-primary text-primary-foreground" : ""}`}>{k}</button>
            ))}
          </div>
          <Input className="max-w-xs" placeholder="Nickname (optional)" value={nick} onChange={(e) => setNick(e.target.value)} />
          <Button variant="gold" onClick={open} disabled={kind === "joint" && hasJoint}>Open {kind} account</Button>
        </div>
        {hasJoint && <p className="mt-2 text-xs text-muted-foreground">You can have only one joint account.</p>}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {accounts.map((a) => {
          const primary = a.account_owners.some((o) => o.user_id === me?.user.id && o.is_primary);
          const sent = inv?.list.filter((i) => i.account_id === a.id) ?? [];
          return (
            <div key={a.id} className="rounded-xl border bg-card p-5 shadow-sm">
              <div className="flex items-center justify-between"><h3 className="text-2xl font-semibold">{a.nickname}</h3><Badge variant={a.status === "active" ? "default" : "secondary"}>{a.status}</Badge></div>
              <p className="font-mono text-sm text-muted-foreground">{a.account_number} · {a.kind}</p>
              <p className="font-mono text-xs text-muted-foreground">Routing {a.routing_number}</p>
              <p className="mt-3 font-display text-3xl font-semibold text-primary">{fmtUsd(a.balance)}</p>
              <div className="mt-3 text-sm"><span className="text-muted-foreground">Owners: </span>{a.account_owners.map((o) => o.profiles?.full_name).join(", ")}</div>
              {a.kind === "joint" && (
                <div className="mt-4 space-y-3 border-t pt-4">
                  {sent.map((i) => <div key={i.id} className="text-xs text-muted-foreground">Invite · {i.invitee?.full_name} — {i.status}</div>)}
                  {a.status === "pending" && <p className="text-xs text-muted-foreground">{a.account_owners.length < 2 ? "Invite a registered customer to continue." : "Awaiting administrator review."}</p>}
                  {primary && a.status === "pending" && (
                    <div className="flex gap-2"><Input placeholder="Co-owner email" value={emails[a.id] ?? ""} onChange={(e) => setEmails({ ...emails, [a.id]: e.target.value })} /><Button variant="navy" onClick={() => invite(a.id)}>Invite</Button></div>
                  )}
                  {primary && a.account_owners.filter((o) => !o.is_primary).map((o) => (
                    <div key={o.user_id} className="flex items-center gap-2">
                      <Switch checked={o.can_transfer} onCheckedChange={async (v) => {
                        const { error } = await supabase.rpc("set_owner_permission", { _account: a.id, _owner: o.user_id, _can_transfer: v });
                        if (error) { toast.error(errMsg(error)); return; }
                        refresh();
                      }} />
                      <span className="text-sm">{o.profiles.full_name}: may transfer credits</span>
                    </div>
                  ))}
                  {primary && (
                    <div className="flex items-center gap-2"><Switch checked={a.dual_authorization} onCheckedChange={(v) => dual(a.id, v)} id={`d-${a.id}`} /><Label htmlFor={`d-${a.id}`} className="text-sm">Require co-owner approval for all transfers</Label></div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
