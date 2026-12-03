import { MapPinOff, RotateCw, Settings2, X } from "lucide-react";
import { ui, useUI } from "@/lib/ui-store";
import { canOpenLocationSettings, openLocationSettings, type LocationIssue } from "@/lib/geolocation";

const COPY: Record<LocationIssue, { title: string; body: string }> = {
  off: {
    title: "Location is turned off",
    body: "Turn on your device's location (GPS) so VMS Nepal can pinpoint this property.",
  },
  denied: {
    title: "Location access is blocked",
    body: "VMS Nepal can't read your position. Allow location access for this app, then try again.",
  },
  timeout: {
    title: "Location took too long",
    body: "We couldn't get a position in time. Turn on GPS or move somewhere with a clearer view of the sky, then try again.",
  },
  unsupported: {
    title: "Location is unavailable",
    body: "This device or browser can't share its position. You can still type coordinates or tap the map.",
  },
};

export function LocationPrompt() {
  const { locationPrompt } = useUI();
  if (!locationPrompt) return null;
  const { issue, retry } = locationPrompt;
  const copy = COPY[issue];
  const close = () => ui.set({ locationPrompt: null });
  const again = () => { ui.set({ locationPrompt: null }); retry(); };
  const canOpen = canOpenLocationSettings();

  return (
    <>
      <div className="fixed inset-0 z-[1200] bg-overlay" onClick={close} />
      <div
        role="alertdialog"
        aria-label={copy.title}
        className="sheet-up fixed inset-x-4 z-[1210] mx-auto max-w-sm rounded-2xl border border-border/60 bg-card p-5 shadow-2xl"
        style={{ bottom: "calc(max(0.75rem, env(safe-area-inset-bottom)) + 4.5rem)" }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
              <MapPinOff className="h-5 w-5" />
            </span>
            <h2 className="text-base font-semibold">{copy.title}</h2>
          </div>
          <button aria-label="Close" onClick={close} className="press tap -mr-1 -mt-1 flex items-center justify-center rounded-full text-muted-foreground"><X className="h-5 w-5" /></button>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">{copy.body}</p>
        {canOpen && (
          <p className="mt-2 text-xs text-muted-foreground">Tip: you can also swipe down from the top of the screen and tap Location to turn it on.</p>
        )}
        <div className="mt-4 flex flex-col gap-2">
          {canOpen && (
            <button
              onClick={() => { openLocationSettings(); }}
              className="press tap flex w-full items-center justify-center gap-2 rounded-xl bg-brand font-semibold text-primary-foreground"
            >
              <Settings2 className="h-4 w-4" />Open Location Settings
            </button>
          )}
          <button onClick={again} className="press tap flex w-full items-center justify-center gap-2 rounded-xl border font-medium">
            <RotateCw className="h-4 w-4" />Try again
          </button>
          <button onClick={close} className="press tap w-full rounded-xl py-2 text-sm text-muted-foreground">Enter location manually</button>
        </div>
      </div>
    </>
  );
}
