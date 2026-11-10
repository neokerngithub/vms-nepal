import { createFileRoute, Link, Outlet, redirect, useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ArrowLeft, Calculator, ChevronRight, Landmark, LogOut, Map, Repeat, Settings, Shield, List } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { Placeholder } from "@/components/Placeholder";
import { Converter } from "@/components/Converter";
import { RecordsList } from "@/components/records/RecordsList";
import { RecordDetail, RecordForm, ReportDialog } from "@/components/records/RecordSheets";
import { useRecords } from "@/lib/records";

const MapView = lazy(() => import("@/components/map/MapView"));
import { Avatar, VerifiedBadge } from "@/components/VerifiedBadge";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
  },
  component: Shell,
});

const tabs = [
  { to: "/map", label: "Map", icon: Map },
  { to: "/records", label: "Records", icon: List },
  { to: "/converter", label: "Converter", icon: Repeat },
] as const;

const titles: Record<string, string> = {
  "/map": "Map", "/records": "Records", "/converter": "Converter",
  "/calculator": "Advanced Calculator", "/rates": "Government Rates",
  "/settings": "Settings", "/admin": "Admin Console",
};

function Shell() {
  const { data: me } = useMe();
  const { data: records = [] } = useRecords();
  const navigate = useNavigate();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const [sheet, setSheet] = useState(false);
  const lastTab = useRef("/map");
  const isTab = tabs.some((t) => t.to === pathname);
  if (isTab) lastTab.current = pathname;

  useEffect(() => { setSheet(false); }, [pathname]);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const name = me?.profile?.full_name || me?.user.email || "";
  const verified = me?.profile?.verification_status === "verified";

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 flex h-12 items-center gap-1 border-b bg-background px-2">
        {isTab ? (
          <span className="px-2 font-display text-base font-bold text-brand">VMS</span>
        ) : (
          <button aria-label="Back" className="tap press flex items-center justify-center rounded-full" onClick={() => router.navigate({ to: lastTab.current })}><ArrowLeft /></button>
        )}
        <h1 className="text-lg font-semibold">{titles[pathname] ?? "VMS"}</h1>
      </header>

       <main className="flex-1 pb-16">
         <section className={pathname === "/map" ? "fixed inset-x-0 bottom-16 top-12 z-0" : "hidden"}>
          <Suspense fallback={<Placeholder title="Loading map" text="Fetching tiles…" />}>
            <MapView records={records} active={pathname === "/map"} canAdd={!!me?.isValuator} />
          </Suspense>
        </section>
        <section className={pathname === "/records" ? "" : "hidden"}><RecordsList /></section>
        <section className={pathname === "/converter" ? "" : "hidden"}><Converter /></section>
        {!isTab && <Outlet />}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid h-16 grid-cols-4 border-t bg-card px-1">
        {tabs.map(({ to, label, icon: Icon }) => {
          const active = pathname === to && !sheet;
          return (
            <Link key={to} to={to} className="press tap flex flex-col items-center justify-center gap-1 text-[10px] font-medium">
              <span className={`flex h-8 w-14 items-center justify-center rounded-full ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}><Icon className="h-5 w-5" /></span>
              <span className={active ? "text-foreground" : "text-muted-foreground"}>{label}</span>
            </Link>
          );
        })}
        <button aria-label="Account and menu" onClick={() => setSheet(true)} className="press tap flex flex-col items-center justify-center gap-1 text-[10px] font-medium">
          <span className={`flex h-8 w-14 items-center justify-center rounded-full ${sheet || !isTab ? "bg-primary" : ""}`}><Avatar url={me?.profile?.avatar_url} name={name} size={24} /></span>
          <span className={sheet || !isTab ? "text-foreground" : "text-muted-foreground"}>Menu</span>
        </button>
      </nav>

      <RecordForm />
      <RecordDetail />
      <ReportDialog />

      {sheet && (
        <>
          <div className="fixed inset-0 z-40 bg-overlay" onClick={() => setSheet(false)} />
          <div role="dialog" aria-label="Account and menu" className="sheet-up fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[85vh] max-w-lg overflow-y-auto rounded-t-3xl border-t bg-card px-4 pb-6 pt-2">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-muted-foreground/40" />
            <div className="flex items-center gap-3 rounded-2xl bg-secondary p-3">
              <Avatar url={me?.profile?.avatar_url} name={name} size={48} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{me?.profile?.full_name || "Unnamed"}</div>
                <div className="truncate text-sm text-muted-foreground">{me?.user.email}</div>
                <div className="mt-1">
                  {verified ? <VerifiedBadge /> : (
                    <span className="text-xs text-muted-foreground">
                      {me?.profile?.verification_status === "pending_approval" ? "Verification in review" : "Not verified"}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="mt-3 flex flex-col gap-1">
              <SheetLink to="/rates" icon={Landmark} label="Government Rates Library" />
              <SheetLink to="/calculator" icon={Calculator} label="Advanced Calculator" />
              <SheetLink to="/settings" icon={Settings} label="Settings" />
              {me?.isAdmin && <SheetLink to="/admin" icon={Shield} label="Admin Console" />}
            </div>
            <button onClick={signOut} className="press tap mt-3 flex w-full items-center justify-center gap-2 rounded-full border font-medium">
              <LogOut className="h-4 w-4" />Sign Out
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function SheetLink({ to, icon: Icon, label }: { to: "/calculator" | "/rates" | "/admin" | "/settings"; icon: typeof Map; label: string }) {
  return (
    <Link to={to} className="press tap flex items-center gap-3 rounded-full px-4 font-medium hover:bg-secondary">
      <Icon className="h-5 w-5 text-primary" /><span className="flex-1">{label}</span><ChevronRight className="h-4 w-4 text-muted-foreground" />
    </Link>
  );
}
