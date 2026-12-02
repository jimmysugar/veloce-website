import { createFileRoute, useNavigate, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/veloce/Logo";
import { errMsg } from "@/lib/format";
import { validateAddress, postalHint, resolveCountry, type AddressErrors } from "@/lib/address";
import { Eye, EyeOff } from "lucide-react";

export const Route = createFileRoute("/auth")({
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (data.user) throw redirect({ to: "/dashboard" });
  },
  validateSearch: (s: Record<string, unknown>): { mode?: "signup" | "signin" } =>
    s["mode"] === "signup" ? { mode: "signup" } : {},
  head: () => ({
    meta: [
      { title: "Sign in | Veloce Bank" },
      { name: "description", content: "Sign in or open a Veloce Bank account." },
      { property: "og:title", content: "Sign in | Veloce Bank" },
      { property: "og:description", content: "Access your Veloce Bank dashboard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const GoogleG = () => (
  <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
);

const ADDRESS_KEYS = ["street", "city", "state", "country", "zip"] as const;
type AddressKey = (typeof ADDRESS_KEYS)[number];

const STATE_HINT: Record<string, string> = {
  US: "State name or 2-letter code, e.g. Texas or TX",
  CA: "Province or territory, e.g. Ontario or ON",
  AU: "State or territory, e.g. Victoria or VIC",
  IN: "State or union territory, e.g. Kerala or KL",
};

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">(search.mode === "signup" ? "signup" : "signin");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [f, setF] = useState({ full_name: "", email: "", password: "", confirm: "", phone: "", street: "", city: "", state: "", country: "", zip: "", date_of_birth: "" });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const blur = (k: string) => () => setTouched((t) => ({ ...t, [k]: true }));

  const errors: AddressErrors = validateAddress(f);
  const shown = (k: AddressKey) => (touched[k] || submitted ? errors[k] : undefined);
  const confirmError = f.confirm && f.confirm !== f.password ? "Passwords do not match" : undefined;
  const showConfirm = touched["confirm"] || submitted ? confirmError : undefined;
  const code = resolveCountry(f.country);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "signup") {
      setSubmitted(true);
      const errs = validateAddress(f);
      const firstBad = ADDRESS_KEYS.find((k) => errs[k]);
      if (firstBad) {
        document.getElementById(`addr-${firstBad}`)?.focus();
        toast.error("Please correct the highlighted address fields.");
        return;
      }
      if (f.password !== f.confirm) {
        document.getElementById("confirm")?.focus();
        toast.error("Passwords do not match.");
        return;
      }
    }
    setBusy(true);
    try {
      if (mode === "signup") {
        const address = `${f.street.trim()}, ${f.city.trim()}, ${f.state.trim()} ${f.zip.trim()}, ${f.country.trim()}`;
        const { error } = await supabase.auth.signUp({
          email: f.email, password: f.password,
          options: { emailRedirectTo: `${window.location.origin}/dashboard`, data: { full_name: f.full_name, phone: f.phone, address, street: f.street, city: f.city, state: f.state, country: f.country, zip: f.zip, date_of_birth: f.date_of_birth } },
        });
        if (error) throw error;
        setSent(true);
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(f.email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        toast.success("Check your email for a reset link.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: f.email, password: f.password });
        if (error) throw error;
        navigate({ to: "/dashboard" });
      }
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  }

  async function google() {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin + "/auth" });
    if (r.error) return void toast.error(errMsg(r.error));
    if (r.redirected) return;
    navigate({ to: "/dashboard" });
  }

  const addr = (k: AddressKey, props: React.ComponentProps<typeof Input>) => ({
    id: `addr-${k}`,
    value: f[k],
    onChange: set(k),
    onBlur: blur(k),
    "aria-invalid": shown(k) ? true : undefined,
    "aria-describedby": shown(k) ? `addr-${k}-error` : undefined,
    ...props,
  });

  return (
    <div className="grid min-h-screen md:grid-cols-2">
      <div className="hidden flex-col justify-between bg-gradient-navy p-10 md:flex">
        <Logo light />
        <div>
          <h2 className="text-4xl font-semibold text-navy-foreground">Your accounts, <span className="text-gradient-gold">composed.</span></h2>
          <p className="mt-3 max-w-sm text-sm text-navy-foreground/70">Private banking, refined for speed.</p>
        </div>
        <p className="text-xs text-navy-foreground/50">© Veloce Bank</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md animate-rise">
          <div className="mb-8 md:hidden"><Logo /></div>
          {sent ? (
            <div className="rounded-xl border bg-card p-8 text-center shadow-elegant">
              <h1 className="text-3xl font-semibold">Confirm your email</h1>
              <p className="mt-3 text-sm text-muted-foreground">We sent a verification link to <strong>{f.email}</strong>. Open it to activate your Veloce profile.</p>
            </div>
          ) : (
            <>
              <h1 className="text-4xl font-semibold">{mode === "signup" ? "Open your profile" : mode === "forgot" ? "Reset password" : "Welcome back"}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{mode === "signup" ? "All fields are required for verification." : "Sign in to your Veloce dashboard."}</p>
              <form onSubmit={submit} className="mt-6 space-y-3" noValidate>
                {mode === "signup" && (
                  <>
                    <Field label="Full name"><Input required value={f.full_name} onChange={set("full_name")} /></Field>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Phone"><Input required type="tel" value={f.phone} onChange={set("phone")} /></Field>
                      <Field label="Date of birth"><Input required type="date" value={f.date_of_birth} onChange={set("date_of_birth")} /></Field>
                    </div>
                    <Field label="Street address" error={shown("street")} errorId="addr-street-error">
                      <Input required autoComplete="street-address" {...addr("street", { placeholder: "12 Main Street, Apt 4" })} />
                    </Field>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="City" error={shown("city")} errorId="addr-city-error">
                        <Input required autoComplete="address-level2" {...addr("city", { placeholder: "Austin" })} />
                      </Field>
                      <Field label="State" error={shown("state")} hint={STATE_HINT[code]} errorId="addr-state-error">
                        <Input required autoComplete="address-level1" {...addr("state", { placeholder: "Texas" })} />
                      </Field>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Country" error={shown("country")} errorId="addr-country-error">
                        <Input required autoComplete="country-name" {...addr("country", { placeholder: "United States" })} />
                      </Field>
                      <Field label="Zip code" error={shown("zip")} hint={`e.g. ${postalHint(f.country)}`} errorId="addr-zip-error">
                        <Input required autoComplete="postal-code" {...addr("zip", { placeholder: "73301" })} />
                      </Field>
                    </div>
                  </>
                )}
                <Field label="Email"><Input required type="email" value={f.email} onChange={set("email")} /></Field>
                {mode !== "forgot" && <Field label="Password"><PasswordInput id="password" minLength={8} value={f.password} onChange={set("password")} onBlur={blur("password")} /></Field>}
                {mode === "signup" && (
                  <Field label="Confirm password" error={showConfirm} errorId="confirm-error">
                    <PasswordInput id="confirm" minLength={8} value={f.confirm} onChange={set("confirm")} onBlur={blur("confirm")} />
                  </Field>
                )}
                <Button type="submit" variant="navy" className="w-full" disabled={busy}>{busy ? "Please wait…" : mode === "signup" ? "Create profile" : mode === "forgot" ? "Send reset link" : "Sign in"}</Button>
              </form>
              {mode !== "forgot" && (
                <Button type="button" variant="outline" className="mt-3 w-full" onClick={google}><GoogleG /> Continue with Google</Button>
              )}
              <div className="mt-5 flex justify-between text-sm">
                <button className="text-primary underline-offset-4 hover:underline" onClick={() => setMode(mode === "signup" ? "signin" : "signup")}>{mode === "signup" ? "Have an account? Sign in" : "New to Veloce? Open a profile"}</button>
                {mode === "signin" && <button className="text-muted-foreground hover:underline" onClick={() => setMode("forgot")}>Forgot password?</button>}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({ label, error, hint, errorId, children }: { label: string; error?: string | undefined; hint?: string | undefined; errorId?: string | undefined; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {error ? (
        <p id={errorId} className="text-xs text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

function PasswordInput(props: React.ComponentProps<typeof Input>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...props} required type={show ? "text" : "password"} className="pr-16" />
      <button type="button" onClick={() => setShow(!show)} className="absolute inset-y-0 right-2 flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}{show ? "Hide" : "Show"}
      </button>
    </div>
  );
}
