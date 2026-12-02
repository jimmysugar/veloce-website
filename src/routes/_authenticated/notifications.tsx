import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { notificationsQuery } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import { PageHeader, meta } from "@/components/veloce/PageHeader";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => meta("Notifications", "Your Veloce Bank alerts and activity notices."),
  component: Notes,
});

function Notes() {
  const qc = useQueryClient();
  const { data = [] } = useQuery(notificationsQuery);
  async function markAll() {
    const ids = data.filter((n) => !n.read).map((n) => n.id);
    if (ids.length) await supabase.from("notifications").update({ read: true }).in("id", ids);
    qc.invalidateQueries({ queryKey: ["notifications"] });
  }
  return (
    <div>
      <PageHeader title="Notifications"><Button variant="outline" onClick={markAll}>Mark all read</Button></PageHeader>
      <div className="space-y-2">
        {data.map((n) => (
          <div key={n.id} className={`rounded-xl border p-4 ${n.read ? "bg-card" : "border-gold bg-accent"}`}>
            <div className="flex justify-between gap-3"><span className="font-semibold">{n.title}</span><span className="text-xs text-muted-foreground">{fmtDate(n.created_at)}</span></div>
            <p className="text-sm text-muted-foreground">{n.body}</p>
          </div>
        ))}
        {!data.length && <p className="text-sm text-muted-foreground">You're all caught up.</p>}
      </div>
    </div>
  );
}
