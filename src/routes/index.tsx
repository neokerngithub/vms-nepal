import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { Calculator, MapPin, Repeat, ShieldCheck } from "lucide-react";
import { Emblem } from "@/components/Emblem";
import { supabase } from "@/integrations/supabase/client";
import { hasCachedSession } from "@/lib/offline-cache";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "VMS — Valuation Management System" },
      { name: "description", content: "One shared source of truth for land market rates in Nepal." },
      { property: "og:title", content: "VMS — Valuation Management System" },
      { property: "og:description", content: "Field records, universal map, Nepalese unit arithmetic and fair market valuation." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const features = [
  { icon: MapPin, title: "Universal Map", text: "Every record as a live pin" },
  { icon: Repeat, title: "Converter", text: "Terai, Hilly and Metric units" },
  { icon: Calculator, title: "Calculator", text: "Fair market & distress value" },
  { icon: ShieldCheck, title: "Governed", text: "Audit logs & role-based access" },
];

function Index() {
  const navigate = useNavigate();
  useEffect(() => {
    if (!navigator.onLine && hasCachedSession()) {
      navigate({ to: "/map", replace: true });
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/map", replace: true });
    });
  }, [navigate]);

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center px-6 py-16 text-center">
      <Emblem size={88} />
      <h1 className="mt-8 text-3xl font-bold leading-tight sm:text-4xl">Valuation Management System</h1>
      <p className="mt-4 text-muted-foreground">
        One shared source of truth for land market rates — field records, a universal map, Nepalese unit arithmetic and fair market valuation.
      </p>
      <div className="mt-10 grid w-full grid-cols-2 gap-3 text-left">
        {features.map(({ icon: Icon, title, text }) => (
          <div key={title} className="rounded-xl border bg-card p-4">
            <Icon className="h-5 w-5 text-verified" />
            <div className="mt-3 font-semibold">{title}</div>
            <div className="text-sm text-muted-foreground">{text}</div>
          </div>
        ))}
      </div>
      <Link to="/auth" className="bg-brand press tap mt-10 inline-flex w-full items-center justify-center rounded-xl px-6 py-3 font-semibold text-primary-foreground">
        Sign in to continue
      </Link>
    </main>
  );
}
