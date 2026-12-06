import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Emblem } from "@/components/Emblem";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { NATIVE_AUTH_REDIRECT_URL } from "@/lib/native";

export const Route = createFileRoute("/native-auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Signing in — VMS" },
      { name: "description", content: "Completing VMS Nepal sign-in." },
      { property: "og:title", content: "Signing in — VMS" },
      { property: "og:description", content: "Completing VMS Nepal sign-in." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NativeAuthBridge,
});

function buildReturnUrl(attempt: string, accessToken: string, refreshToken: string): string {
  const hash = new URLSearchParams({ access_token: accessToken, refresh_token: refreshToken }).toString();
  return `${NATIVE_AUTH_REDIRECT_URL}?attempt=${encodeURIComponent(attempt)}#${hash}`;
}

function NativeAuthBridge() {
  const [status, setStatus] = useState("Connecting to Google sign-in…");
  const [returnHref, setReturnHref] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const attempt = params.get("attempt") ?? "";
    if (!/^[a-f0-9]{64}$/i.test(attempt)) {
      setStatus("Invalid sign-in request. Return to the VMS Nepal app and try again.");
      return;
    }

    let cancelled = false;
    async function run() {
      const { data } = await supabase.auth.getSession();
      if (data.session?.access_token && data.session?.refresh_token) {
        const href = buildReturnUrl(attempt, data.session.access_token, data.session.refresh_token);
        if (!cancelled) {
          setReturnHref(href);
          setStatus("Sign-in complete. Returning to VMS Nepal…");
          window.location.href = href;
        }
        return;
      }

      const res = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: `${window.location.origin}/native-auth?attempt=${encodeURIComponent(attempt)}`,
      });
      if (cancelled) return;
      if (res.error) {
        setStatus(res.error.message || "Google sign-in failed. Return to VMS Nepal and try again.");
        return;
      }
      if (res.redirected) return;
      const href = buildReturnUrl(attempt, res.tokens.access_token, res.tokens.refresh_token);
      setReturnHref(href);
      setStatus("Sign-in complete. Returning to VMS Nepal…");
      window.location.href = href;
    }
    void run();
    return () => { cancelled = true; };
  }, []);

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center px-6 text-center">
      <Emblem size={72} />
      <p className="mt-6 text-sm text-muted-foreground">{status}</p>
      {returnHref && (
        <a href={returnHref} className="bg-brand press tap mt-6 inline-flex w-full items-center justify-center rounded-xl px-5 font-semibold text-primary-foreground">
          Return to VMS Nepal
        </a>
      )}
    </main>
  );
}