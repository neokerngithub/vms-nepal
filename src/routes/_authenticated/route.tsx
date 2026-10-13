import { createFileRoute, Link, Outlet, useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, BadgeCheck, Calculator, Landmark, LogOut, Map, Menu, Repeat, Settings, Shield, List } from "lucide-react";
import { setSession, useSession } from "@/lib/session";

export const Route = createFileRoute("/_shell")({ ssr: false, component: Shell });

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
  const { session, ready } = useSession();
  const navigate = useNavigate();
  const router = useRouter();
  const { pathname } = useLocation();
  const [drawer, setDrawer] = useState(false);
  const [profile, setProfile] = useState(false);
  const lastTab = useRef("/map");
  const isTab = tabs.some((t) => t.to === pathname);
  if (isTab) lastTab.current = pathname;

  useEffect(() => {
    if (ready && !session) navigate({ to: "/auth", replace: true });
  }, [ready, session, navigate]);
  useEffect(() => { setDrawer(false); setProfile(false); }, [pathname]);
  if (!session) return null;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-background px-2">
        {isTab ? (
          <button aria-label="Open menu" className="tap press flex items-center justify-center rounded-xl" onClick={() => setDrawer(true)}><Menu /></button>
        ) : (
          <button aria-label="Back" className="tap press flex items-center justify-center rounded-xl" onClick={() => router.navigate({ to: lastTab.current })}><ArrowLeft /></button>
        )}
        <h1 className="text-lg font-semibold">{titles[pathname] ?? "VMS"}</h1>
        <button aria-label="Profile" onClick={() => setProfile((p) => !p)} className="tap press bg-brand flex items-center justify-center rounded-full font-semibold text-primary-foreground">
          {session.name.charAt(0).toUpperCase()}
        </button>
      </header>

      <main className="flex-1 pb-20">
        {/* Keep-alive tab panels: always mounted, toggled with CSS */}
        <section className={pathname === "/map" ? "" : "hidden"}><Placeholder title="Universal Map" text="Every record will appear here as a live pin." /></section>
        <section className={pathname === "/records" ? "" : "hidden"}><Placeholder title="Records" text="Field records will be listed here." /></section>
        <section className={pathname === "/converter" ? "" : "hidden"}><Placeholder title="Converter" text="Terai, Hilly and Metric unit conversion." /></section>
        {!isTab && <Outlet />}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 gap-2 border-t bg-card p-2">
        {tabs.map(({ to, label, icon: Icon }) => {
          const active = pathname === to;
          return (
            <Link key={to} to={to} className={`press tap flex flex-col items-center justify-center rounded-xl py-1 text-xs font-medium ${active ? "bg-brand text-primary-foreground" : "text-muted-foreground"}`}>
              <Icon className="h-5 w-5" />{label}
            </Link>
          );
        })}
      </nav>

      {profile && (
        <>
          <div className="fixed inset-0 z-40 bg-overlay" onClick={() => setProfile(false)} />
          <div className="fixed right-3 top-16 z-50 w-72 rounded-2xl border bg-card p-5">
            <div className="flex items-center gap-3">
              <div className="bg-brand flex h-12 w-12 items-center justify-center rounded-full text-lg font-bold text-primary-foreground">{session.name.charAt(0).toUpperCase()}</div>
              <div className="min-w-0">
                <div className="truncate font-semibold">{session.name}</div>
                <div className="truncate text-sm text-muted-foreground">{session.email}</div>
              </div>
            </div>
            {session.verified && (
              <div className="mt-4 inline-flex items-center gap-1 rounded-full border border-verified px-3 py-1 text-xs text-verified"><BadgeCheck className="h-4 w-4" />NEC / DEAN Verified</div>
            )}
            <button onClick={() => { setSession(null); navigate({ to: "/", replace: true }); }} className="press tap mt-4 flex w-full items-center justify-center gap-2 rounded-xl border font-medium">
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
            {session.isAdmin && <DrawerLink to="/admin" icon={Shield} label="Admin Console" />}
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

export function Placeholder({ title, text }: { title: string; text: string }) {
  return (
    <div className="mx-auto max-w-xl p-6">
      <div className="rounded-2xl border bg-card p-8 text-center">
        <h2 className="text-xl font-semibold">{title}</h2>
        <p className="mt-2 text-muted-foreground">{text}</p>
      </div>
    </div>
  );
}
