import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { errMsg, fmtDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type SupportMessage = Database["public"]["Tables"]["support_messages"]["Row"];

interface SupportConversationProps {
  requestId: string;
  customerId: string;
  customerName: string;
  initialMessage: string;
  createdAt: string;
  messages: SupportMessage[];
  viewer: "customer" | "admin";
}

export function SupportConversation({ requestId, customerId, customerName, initialMessage, createdAt, messages, viewer }: SupportConversationProps) {
  const qc = useQueryClient();
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const ordered = [...messages].sort((a, b) => a.created_at.localeCompare(b.created_at));

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!reply.trim()) return;
    setBusy(true);
    const { error } = await supabase.rpc("send_support_reply", { _request: requestId, _message: reply });
    setBusy(false);
    if (error) return void toast.error(errMsg(error));
    setReply("");
    toast.success("Reply sent");
    qc.invalidateQueries({ queryKey: ["support"] });
    qc.invalidateQueries({ queryKey: ["admin", "support"] });
    qc.invalidateQueries({ queryKey: ["notifications"] });
  }

  return (
    <div className="space-y-4">
      <div className="max-h-[32rem] space-y-3 overflow-y-auto pr-1">
        <Message body={initialMessage} createdAt={createdAt} customer customerName={customerName} viewer={viewer} />
        {ordered.map((message) => (
          <Message
            key={message.id}
            body={message.body}
            createdAt={message.created_at}
            customer={message.sender_id === customerId}
            customerName={customerName}
            viewer={viewer}
          />
        ))}
      </div>
      <form onSubmit={send} className="space-y-2 border-t pt-4">
        <Textarea
          required
          maxLength={4000}
          rows={3}
          aria-label="Write a reply"
          placeholder="Write a reply…"
          value={reply}
          onChange={(e) => setReply(e.target.value)}
        />
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">Replying keeps the request open and notifies the other person.</p>
          <Button variant="navy" disabled={busy || !reply.trim()}>{busy ? "Sending…" : "Send reply"}</Button>
        </div>
      </form>
    </div>
  );
}

function Message({ body, createdAt, customer, customerName, viewer }: { body: string; createdAt: string; customer: boolean; customerName: string; viewer: "customer" | "admin" }) {
  const label = customer ? (viewer === "customer" ? "You" : customerName) : (viewer === "admin" ? "You · Veloce Support" : "Veloce Support");
  return (
    <div className={`flex ${customer ? "justify-start" : "justify-end"}`}>
      <div className={`max-w-[90%] rounded-2xl px-4 py-3 sm:max-w-[80%] ${customer ? "rounded-tl-sm bg-muted" : "rounded-tr-sm bg-primary text-primary-foreground"}`}>
        <div className={`mb-1 text-xs font-semibold ${customer ? "text-muted-foreground" : "text-primary-foreground/75"}`}>{label} · {fmtDate(createdAt)}</div>
        <p className="whitespace-pre-wrap break-words text-sm">{body}</p>
      </div>
    </div>
  );
}
