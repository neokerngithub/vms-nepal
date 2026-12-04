import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Emblem } from "@/components/Emblem";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { isCapacitorNative, NATIVE_AUTH_REDIRECT_URL, openNativeOAuth } from "@/lib/native";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — VMS" },
      { name: "description", content: "Sign in to the Valuation Management System." },
      { property: "og:title", content: "Sign in — VMS" },
      { property: "og:description", content: "Access VMS field records and valuations." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const input = "tap w-full rounded-xl border bg-card px-4 placeholder:text-muted-foreground";

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { if (data.session?.user) navigate({ to: "/map", replace: true }); });
  }, [navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMsg(error.message); else navigate({ to: "/map", replace: true });
    } else {
      const { error } = await supabase.auth.signUp({
        email, password,
        options: { emailRedirectTo: window.location.origin, data: { full_name: name } },
      });
      setMsg(error ? error.message : "Check your email to confirm your account, then sign in.");
    }
    setBusy(false);
  }

  async function google() {
    if (isCapacitorNative()) {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: NATIVE_AUTH_REDIRECT_URL, skipBrowserRedirect: true },
      });
      if (error || !data?.url) {
        setMsg(error?.message ?? "Google sign-in failed");
        return;
      }
      await openNativeOAuth(data.url);
      return;
    }
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r.error) { setMsg(r.error.message ?? "Google sign-in failed"); return; }
    if (r.redirected) return;
    navigate({ to: "/map", replace: true });
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6">
      <div className="flex justify-center"><Emblem size={80} /></div>
      <h1 className="mt-5 text-center text-2xl font-bold">{mode === "in" ? "Sign in to VMS" : "Create VMS account"}</h1>
      <p className="mt-1 text-center text-xs text-muted-foreground">Valuation Management System</p>
      <button onClick={google} className="press tap mt-8 w-full rounded-xl border bg-card font-medium">Continue with Google</button>
      <div className="my-4 text-center text-xs text-muted-foreground">or</div>
      <form className="space-y-3" onSubmit={submit}>
        {mode === "up" && <input className={input} placeholder="Full name, e.g. Ram Sharma" value={name} onChange={(e) => setName(e.target.value)} required />}
        <input required type="email" className={input} placeholder="Email, e.g. ram@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input required type="password" minLength={6} className={input} placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button disabled={busy} className="bg-brand press tap w-full rounded-xl font-semibold text-primary-foreground disabled:opacity-60">
          {mode === "in" ? "Sign in" : "Sign up"}
        </button>
      </form>
      {msg && <p className="mt-4 text-center text-sm text-muted-foreground">{msg}</p>}
      <button onClick={() => { setMode(mode === "in" ? "up" : "in"); setMsg(null); }} className="tap mt-4 text-sm text-verified">
        {mode === "in" ? "New here? Create an account" : "Already have an account? Sign in"}
      </button>
    </main>
  );
}
