import { createFileRoute, Link, Outlet, redirect, useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ArrowLeft, Calculator, ChevronRight, CloudUpload, Landmark, LogOut, Map, Repeat, Settings, Shield, List, WifiOff, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { Placeholder } from "@/components/Placeholder";
import { Converter } from "@/components/Converter";
import { RecordsList } from "@/components/records/RecordsList";
import { RecordDetail, RecordForm, ReportDialog } from "@/components/records/RecordSheets";
import { useRecords } from "@/lib/records";
import { ui, useUI } from "@/lib/ui-store";
import { DocViewer } from "@/components/DocViewer";
import { LocationPrompt } from "@/components/LocationPrompt";
import { clearOfflineCache, hydrateOfflineCache } from "@/lib/offline-cache";
import { bootUser } from "@/lib/offline-identity";
import { Button } from "@/components/ui/button";
import { useOnlineStatus } from "@/lib/pwa";
import { useOutbox } from "@/lib/offline-outbox";
import { subscribeNativeBackButton } from "@/lib/native";

const CalculatorPage = lazy(() => import("@/components/Calculator").then((m) => ({ default: m.CalculatorPage })));
const MapView = lazy(() => import("@/components/map/MapView"));
import { Avatar, VerifiedBadge } from "@/components/VerifiedBadge";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    const user = await bootUser();
    if (!user) throw redirect({ to: "/auth" });
    hydrateOfflineCache(context.queryClient);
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
  const [calculatorLoaded, setCalculatorLoaded] = useState(false);
  const online = useOnlineStatus();
  const outbox = useOutbox();
  const lastTab = useRef("/map");
  const isTab = tabs.some((t) => t.to === pathname);
  const keyboardOpen = useKeyboardOpen();
  // The dock belongs to the three main tabs only; subpages use the header Back button.
  const showDock = (isTab || sheet) && !keyboardOpen;
  if (isTab) lastTab.current = pathname;

  const { detailId, form, reportId, doc } = useUI();
  const sheetOpen = !!(detailId || form || reportId);
  useEffect(() => { setSheet(false); ui.set({ detailId: null, form: null, reportId: null, doc: null, locationPrompt: null }); }, [pathname]);
  useEffect(() => { if (pathname === "/calculator") setCalculatorLoaded(true); }, [pathname]);
  useEffect(() => { if (doc) setSheet(false); }, [doc]);
  useEffect(() => {
    return subscribeNativeBackButton(() => {
      const cur = ui.get();
      if (cur.locationPrompt) { ui.set({ locationPrompt: null }); return true; }
      if (cur.doc) { ui.set({ doc: null }); return true; }
      if (sheet) { setSheet(false); return true; }
      if (cur.reportId) { ui.set({ reportId: null }); return true; }
      if (cur.form) { ui.set({ form: null }); return true; }
      if (cur.detailId) { ui.set({ detailId: null }); return true; }
      if (!isTab) {
        void router.navigate({ to: lastTab.current });
        return true;
      }
      if (pathname !== "/map") {
        void router.navigate({ to: "/map" });
        return true;
      }
      return false;
    });
  }, [sheet, isTab, pathname, router]);

  async function signOut() {
    if (outbox.length && !confirm("You have unsynced changes. Signing out will discard them on this device. Sign out anyway?")) return;
    await queryClient.cancelQueries();
    queryClient.clear();
    clearOfflineCache();
    await supabase.auth.signOut({ scope: "local" });
    navigate({ to: "/auth", replace: true });
  }

  const name = me?.profile?.full_name || me?.user.email || "";
  const verified = me?.profile?.verification_status === "verified";

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-border/60 bg-card/80 backdrop-blur-xl px-2" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <div className="flex h-12 items-center gap-1">
          {isTab ? null : (
            <Button variant="ghost" aria-label="Back" className="tap press flex items-center justify-center rounded-full" onClick={() => router.navigate({ to: lastTab.current })}><ArrowLeft /></Button>
          )}
          <h1 className={`text-lg font-semibold ${isTab ? "pl-2" : ""}`}>{titles[pathname] ?? "VMS"}</h1>
          <div className="ml-auto flex items-center gap-1.5">
            {outbox.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-1 text-xs font-medium text-primary">
                <CloudUpload className="h-3.5 w-3.5" />{outbox.length} Pending
              </span>
            )}
            {!online && (
              <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-muted-foreground">
                <WifiOff className="h-3.5 w-3.5" />Offline
              </span>
            )}
          </div>
        </div>
      </header>

       <main className={`flex-1 ${showDock ? "pb-32" : "pb-[calc(env(safe-area-inset-bottom)+1.5rem)]"}`}>
         <section className={pathname === "/map" ? "fixed inset-0 z-0" : "hidden"}>
          <Suspense fallback={<Placeholder title="Loading map" text="Fetching tiles…" />}>
            <MapView records={records} active={pathname === "/map"} canAdd={!!me?.isValuator} />
          </Suspense>
        </section>
        <section className={pathname === "/records" ? "tab-in" : "hidden"}><RecordsList /></section>
        <section className={pathname === "/converter" ? "tab-in" : "hidden"}><Converter /></section>
        {(calculatorLoaded || pathname === "/calculator") && <section className={pathname === "/calculator" ? "tab-in" : "hidden"}><Suspense fallback={null}><CalculatorPage /></Suspense></section>}
        <div className={!isTab && pathname !== "/calculator" ? "tab-in" : "hidden"}><Outlet /></div>

      </main>

      {showDock && (pathname !== "/map" || sheetOpen) && !doc && <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-0 z-[1050] h-24 bg-linear-to-t from-background via-background/60 to-transparent" />}
      {showDock && <nav className="fixed inset-x-0 z-[1100] mx-auto flex max-w-lg items-center gap-2 px-3" style={{ bottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
        <div className="relative grid h-14 flex-1 grid-cols-3 rounded-full border border-border/60 bg-card/80 p-1 shadow-2xl backdrop-blur-xl">
          {(() => { const i = tabs.findIndex((t) => t.to === pathname); return (
            <span aria-hidden className="nav-pill absolute inset-y-1 left-1 rounded-full bg-primary" style={{ width: "calc((100% - 0.5rem) / 3)", transform: `translate3d(${Math.max(i, 0) * 100}%,0,0)`, opacity: i < 0 || sheet ? 0 : 1 }} />
          ); })()}
          {tabs.map(({ to, label, icon: Icon }) => {
            const active = pathname === to && !sheet;
            return (
              <Link key={to} to={to} onClick={() => { setSheet(false); ui.set({ detailId: null, form: null, reportId: null, doc: null }); }} className={`press relative z-10 flex flex-col items-center justify-center rounded-full transition-colors duration-300 text-xs font-semibold ${active ? "text-primary-foreground" : "text-muted-foreground"}`}>
                <Icon className="h-5 w-5" /><span>{label}</span>
              </Link>
            );
          })}
        </div>
        <Button variant="ghost" aria-label={sheet ? "Close menu" : "Open profile menu"} onClick={() => { ui.set({ detailId: null, form: null, reportId: null }); setSheet((s) => !s); }} className={`press flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border p-0 shadow-lg ${sheet ? "bg-primary text-primary-foreground" : "bg-card/80 backdrop-blur-xl"}`}>
          {sheet ? <X className="h-6 w-6" /> : <Avatar url={me?.profile?.avatar_url} name={name} size={56} />}
        </Button>
      </nav>}

      <RecordForm />
      <RecordDetail />
      <ReportDialog />
      {doc && <DocViewer {...doc} onClose={() => ui.set({ doc: null })} />}
      <LocationPrompt />

      {sheet && (
        <>
          <div className="fixed inset-0 z-[1080] bg-overlay" onClick={() => setSheet(false)} />
          <div role="dialog" aria-label="Account and menu" className="sheet-up fixed inset-x-3 z-[1150] mx-auto max-h-[70vh] max-w-md overflow-y-auto rounded-3xl border border-border/60 bg-card/85 p-4 shadow-xl backdrop-blur-xl" style={{ bottom: "calc(max(0.75rem, env(safe-area-inset-bottom)) + 4.25rem)" }}>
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
              <SheetLink to="/rates" icon={Landmark} label="Government Rates Library" onSelect={() => setSheet(false)} />
              <SheetLink to="/calculator" icon={Calculator} label="Advanced Calculator" onSelect={() => setSheet(false)} />
              <SheetLink to="/settings" icon={Settings} label="Settings" onSelect={() => setSheet(false)} />
              {me?.isAdmin && <SheetLink to="/admin" icon={Shield} label="Admin Console" onSelect={() => setSheet(false)} />}
            </div>
            <Button variant="ghost" onClick={signOut} className="press tap mt-3 flex w-full items-center justify-center gap-2 rounded-full border font-medium">
              <LogOut className="h-4 w-4" />Sign Out
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function SheetLink({ to, icon: Icon, label, onSelect }: { to: "/calculator" | "/rates" | "/admin" | "/settings"; icon: typeof Map; label: string; onSelect: () => void }) {
  return (
    <Link to={to} preload="intent" onClick={onSelect} className="press tap flex items-center gap-3 rounded-full px-4 font-medium hover:bg-secondary">
      <Icon className="h-5 w-5 text-primary" /><span className="flex-1">{label}</span><ChevronRight className="h-4 w-4 text-muted-foreground" />
    </Link>
  );
}

/** True while the on-screen keyboard shrinks the visible viewport, so the dock never floats mid-screen. */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const check = () => setOpen(window.innerHeight - vv.height > 150);
    vv.addEventListener("resize", check);
    return () => vv.removeEventListener("resize", check);
  }, []);
  return open;
}
