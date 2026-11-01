import { createFileRoute, Link, Outlet, redirect, useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ArrowLeft, Calculator, Landmark, LogOut, Map, Menu, Repeat, Settings, Shield, List } from "lucide-react";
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
  const [drawer, setDrawer] = useState(false);
  const [profile, setProfile] = useState(false);
  const lastTab = useRef("/map");
  const isTab = tabs.some((t) => t.to === pathname);
  if (isTab) lastTab.current = pathname;

  useEffect(() => { setDrawer(false); setProfile(false); }, [pathname]);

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
       <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b bg-background px-2">
        {isTab ? (
          <button aria-label="Open menu" className="tap press flex items-center justify-center rounded-xl" onClick={() => setDrawer(true)}><Menu /></button>
        ) : (
          <button aria-label="Back" className="tap press flex items-center justify-center rounded-xl" onClick={() => router.navigate({ to: lastTab.current })}><ArrowLeft /></button>
        )}
        <h1 className="text-lg font-semibold">{titles[pathname] ?? "VMS"}</h1>
        <button aria-label="Profile" onClick={() => setProfile((p) => !p)} className="tap press flex items-center justify-center rounded-full">
          <Avatar url={me?.profile?.avatar_url} name={name} size={40} />
        </button>
      </header>

       <main className="flex-1 pb-14">
         <section className={pathname === "/map" ? "fixed inset-x-0 bottom-14 top-12 z-0" : "hidden"}>
          <Suspense fallback={<Placeholder title="Loading map" text="Fetching tiles…" />}>
            <MapView records={records} active={pathname === "/map"} canAdd={!!me?.isValuator} />
          </Suspense>
        </section>
        <section className={pathname === "/records" ? "" : "hidden"}><RecordsList /></section>
        <section className={pathname === "/converter" ? "" : "hidden"}><Converter /></section>
        {!isTab && <Outlet />}
      </main>

       <nav className="fixed inset-x-0 bottom-0 z-30 grid h-14 grid-cols-3 gap-2 border-t bg-card px-2 py-1">
        {tabs.map(({ to, label, icon: Icon }) => {
          const active = pathname === to;
          return (
             <Link key={to} to={to} className={`press tap flex flex-col items-center justify-center rounded-lg text-[10px] font-medium ${active ? "bg-brand text-primary-foreground" : "text-muted-foreground"}`}>
              <Icon className="h-5 w-5" />{label}
            </Link>
          );
        })}
      </nav>

      <RecordForm />
      <RecordDetail />
      <ReportDialog />

      {profile && (
        <>
          <div className="fixed inset-0 z-40 bg-overlay" onClick={() => setProfile(false)} />
           <div className="fixed right-3 top-12 z-50 w-72 rounded-2xl border bg-card p-5">
            <div className="flex items-center gap-3">
              <Avatar url={me?.profile?.avatar_url} name={name} size={48} />
              <div className="min-w-0">
                <div className="truncate font-semibold">{me?.profile?.full_name || "Unnamed"}</div>
                <div className="truncate text-sm text-muted-foreground">{me?.user.email}</div>
              </div>
            </div>
            <div className="mt-4">
              {verified ? <VerifiedBadge /> : (
                <span className="text-xs text-muted-foreground">
                  {me?.profile?.verification_status === "pending_approval" ? "Verification in review" : "Not verified"}
                </span>
              )}
            </div>
            <button onClick={signOut} className="press tap mt-4 flex w-full items-center justify-center gap-2 rounded-xl border font-medium">
              <LogOut className="h-4 w-4" />Sign Out
            </button>
          </div>
        </>
      )}

      {drawer && (
        <>
          <div className="fixed inset-0 z-40 bg-overlay" onClick={() => setDrawer(false)} />
          <aside className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r bg-card p-4">
            <div className="mb-4 px-2 font-display text-lg font-bold text-brand">VMS</div>
            <DrawerLink to="/calculator" icon={Calculator} label="Advanced Calculator" />
            <DrawerLink to="/rates" icon={Landmark} label="Government Rates Library" />
            {me?.isAdmin && <DrawerLink to="/admin" icon={Shield} label="Admin Console" />}
            <DrawerLink to="/settings" icon={Settings} label="Settings" />
            <footer className="mt-auto text-center text-xs text-muted-foreground">
              <div>Terms of Service | Privacy Policy | About VMS</div>
              <div className="mt-2">VMS v1.5.0 (Build 2026.10)</div>
            </footer>
          </aside>
        </>
      )}
    </div>
  );
}

function DrawerLink({ to, icon: Icon, label }: { to: "/calculator" | "/rates" | "/admin" | "/settings"; icon: typeof Map; label: string }) {
  return (
    <Link to={to} className="press tap flex items-center gap-3 rounded-xl px-3 font-medium hover:bg-secondary">
      <Icon className="h-5 w-5 text-verified" />{label}
    </Link>
  );
}
