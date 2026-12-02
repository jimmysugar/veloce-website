import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Logo } from "@/components/veloce/Logo";
import { errMsg } from "@/lib/format";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset password | Veloce Bank" },
      { name: "description", content: "Set a new Veloce Bank password." },
      { property: "og:title", content: "Reset password | Veloce Bank" },
      { property: "og:description", content: "Set a new Veloce Bank password." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Reset,
});

function Reset() {
  const [pw, setPw] = useState("");
  const navigate = useNavigate();
  async function go(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) return void toast.error(errMsg(error));
    toast.success("Password updated");
    navigate({ to: "/dashboard" });
  }
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <form onSubmit={go} className="w-full max-w-sm space-y-4 rounded-xl border bg-card p-8 shadow-elegant">
        <Logo />
        <h1 className="text-3xl font-semibold">Choose a new password</h1>
        <Input type="password" required minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password" />
        <Button variant="navy" className="w-full">Update password</Button>
      </form>
    </div>
  );
}
