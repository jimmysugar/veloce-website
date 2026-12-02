import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { meQuery } from "@/lib/data";
import { errMsg, fmtDate } from "@/lib/format";
import { PageHeader, meta } from "@/components/veloce/PageHeader";
import { SupportConversation } from "@/components/veloce/SupportConversation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/_authenticated/support")({
  head: () => meta("Support", "Contact Veloce Bank support and continue your conversations."),
  component: Support,
});

function Support() {
  const qc = useQueryClient();
  const { data: me } = useQuery(meQuery);
  const { data = [] } = useQuery({
    queryKey: ["support", me?.user.id],
    enabled: !!me,
    queryFn: async () => {
      if (!me) return [];
      const { data, error } = await supabase
        .from("support_requests")
        .select("*, support_messages(*)")
        .eq("user_id", me.user.id)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.rpc("create_support_request", { _subject: subject, _message: message });
    setBusy(false);
    if (error) return void toast.error(errMsg(error));
    toast.success("Request sent");
    setSubject("");
    setMessage("");
    qc.invalidateQueries({ queryKey: ["support"] });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Contact support" subtitle="Send a message and continue the conversation with our team here." />
      <form onSubmit={send} className="space-y-3 rounded-xl border bg-card p-5">
        <Input required maxLength={200} placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
        <Textarea required maxLength={4000} rows={5} placeholder="How can we help?" value={message} onChange={(e) => setMessage(e.target.value)} />
        <Button variant="navy" disabled={busy}>{busy ? "Sending…" : "Send request"}</Button>
      </form>
      <div className="space-y-4">
        {data.map((request) => (
          <section key={request.id} className="rounded-xl border bg-card p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold">{request.subject}</h2>
                <p className="text-xs text-muted-foreground">Started {fmtDate(request.created_at)}</p>
              </div>
              <Badge variant={request.status === "resolved" ? "secondary" : "default"}>{request.status}</Badge>
            </div>
            <SupportConversation
              requestId={request.id}
              customerId={request.user_id}
              customerName="You"
              initialMessage={request.message}
              createdAt={request.created_at}
              messages={request.support_messages}
              viewer="customer"
            />
          </section>
        ))}
        {!data.length && <p className="text-sm text-muted-foreground">No support conversations yet.</p>}
      </div>
    </div>
  );
}
