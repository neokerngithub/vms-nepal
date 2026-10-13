import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Emblem } from "@/components/Emblem";
import { setSession } from "@/lib/session";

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

function AuthPage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6">
      <div className="flex justify-center"><Emblem /></div>
      <h1 className="mt-6 text-center text-2xl font-bold">Sign in</h1>
      <form
        className="mt-8 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          setSession({ name: name || "Valuator", email, verified: true, isAdmin: true });
          navigate({ to: "/map", replace: true });
        }}
      >
        <input className="tap w-full rounded-xl border bg-card px-4 placeholder:text-muted-foreground" placeholder="Full name, e.g. Ram Sharma" value={name} onChange={(e) => setName(e.target.value)} />
        <input required type="email" className="tap w-full rounded-xl border bg-card px-4 placeholder:text-muted-foreground" placeholder="Email, e.g. ram@vmsnepal.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="bg-brand press tap w-full rounded-xl font-semibold text-primary-foreground">Continue</button>
      </form>
    </main>
  );
}
