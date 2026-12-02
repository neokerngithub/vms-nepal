import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { TransformComponent, TransformWrapper } from "react-zoom-pan-pinch";
import { ExternalLink, Minus, Plus, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { driveEmbed } from "@/lib/drive";

const PdfDocument = lazy(() => import("@/components/PdfDocument"));

class PdfBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override componentDidCatch() { this.props.onError(); }
  override render() { return this.state.failed ? null : this.props.children; }
}

/** Browser-loaded PDF.js viewer with explicit alternatives for restricted documents. */
export function DocViewer({ url, title, onClose }: { url: string; title: string; onClose: () => void }) {
  const [failed, setFailed] = useState(false);
  const [google, setGoogle] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [driveZoom, setDriveZoom] = useState(1);
  const drive = driveEmbed(url);
  const driveWrapRef = useRef<HTMLDivElement>(null);
  const pinchRef = useRef<{ dist: number; zoom: number } | null>(null);

  useEffect(() => {
    setHydrated(true);
    setFailed(false);
    setGoogle(false);
    setDriveZoom(1);
  }, [url]);

  useEffect(() => {
    const el = driveWrapRef.current;
    if (!drive || !el) return;
    const dist = (t: TouchList) => Math.hypot(t[0]!.clientX - t[1]!.clientX, t[0]!.clientY - t[1]!.clientY);
    const onStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        pinchRef.current = { dist: dist(e.touches), zoom: driveZoom };
      }
    };
    const onMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchRef.current && pinchRef.current.dist > 0) {
        e.preventDefault();
        const scale = dist(e.touches) / pinchRef.current.dist;
        const next = Math.min(4, Math.max(1, +(pinchRef.current.zoom * scale).toFixed(2)));
        setDriveZoom(next);
      }
    };
    const onEnd = () => { pinchRef.current = null; };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd, { passive: true });
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
    };
  }, [drive, driveZoom]);

  useEffect(() => {
    const root = document.documentElement;
    const prevRootOverflow = root.style.overflow;
    const prevRootOverscroll = root.style.overscrollBehavior;
    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyOverscroll = document.body.style.overscrollBehavior;
    root.style.overflow = "hidden";
    root.style.overscrollBehavior = "none";
    document.body.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", escape);
    return () => {
      root.style.overflow = prevRootOverflow;
      root.style.overscrollBehavior = prevRootOverscroll;
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.overscrollBehavior = prevBodyOverscroll;
      document.removeEventListener("keydown", escape);
    };
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[1040] flex flex-col bg-background touch-manipulation" style={{ paddingBottom: "calc(6.25rem + env(safe-area-inset-bottom))", paddingTop: "env(safe-area-inset-top)" }}>
      <TransformWrapper key={url} minScale={0.5} maxScale={6} wheel={{ disabled: true }} pinch={{ disabled: false }} doubleClick={{ mode: "zoomIn" }} panning={{ excluded: ["iframe"] }}>
        {({ zoomIn, zoomOut, resetTransform }) => (
          <>
            <header className="flex h-12 shrink-0 items-center gap-2 border-b bg-card px-2">
              <Button variant="ghost" size="icon" aria-label="Close document" title="Close document" autoFocus onClick={onClose} className="tap press shrink-0"><X /></Button>
              <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{title}</h2>
            </header>
            <div className="flex shrink-0 items-center justify-between gap-1 border-b bg-card px-2 py-1">
              <div className="flex gap-1">
                <Button variant="ghost" size="icon" aria-label="Zoom out" title="Zoom out" disabled={google} onClick={() => drive ? setDriveZoom((z) => Math.max(1, +(z - 0.5).toFixed(2))) : zoomOut()} className="tap press"><Minus /></Button>
                <Button variant="ghost" size="icon" aria-label="Zoom in" title="Zoom in" disabled={google} onClick={() => drive ? setDriveZoom((z) => Math.min(4, z + 0.5)) : zoomIn()} className="tap press"><Plus /></Button>
                <Button variant="ghost" size="icon" aria-label="Reset zoom" title="Reset zoom" disabled={google} onClick={() => drive ? setDriveZoom(1) : resetTransform()} className="tap press"><RotateCcw /></Button>
              </div>
              <Button asChild className="tap press bg-brand text-primary-foreground px-3 text-xs"><a href={url} target="_blank" rel="noopener noreferrer"><ExternalLink />{drive ? "Open in Google Drive" : /\.pdf(?:\?|$)/i.test(url) ? "Download PDF" : "Open Link"}</a></Button>
            </div>
            <div className="relative min-h-0 flex-1 overflow-auto overscroll-contain bg-background">
              {drive ? <div ref={driveWrapRef} className="h-full w-full overflow-auto overscroll-contain" style={{ touchAction: "pan-x pan-y" }}>
                <div style={{ width: `${driveZoom * 100}%`, height: `${driveZoom * 100}%`, minHeight: "100%" }} className="relative flex flex-col overflow-hidden">
                  <iframe title={`${title} — Google Drive`} src={drive.embedUrl} allow="autoplay" referrerPolicy="no-referrer" className="w-full flex-1 border-0 bg-background" style={drive.kind === "file" ? { marginTop: -56, height: "calc(100% + 56px)" } : undefined} />
                </div>
                <p className="p-2 text-center text-xs text-muted-foreground">If Google asks you to sign in, the file must be shared as "Anyone with the link can view".</p>
              </div> : failed ? <div className="flex h-full flex-col">
                <div className="space-y-3 border-b p-4 text-center">
                  <p role="status" className="text-sm text-muted-foreground">Inline preview is restricted or this link is not a PDF.</p>
                  {!google && <><Button variant="outline" className="tap press" onClick={() => setGoogle(true)}>Try Google Docs Viewer</Button><p className="text-xs text-muted-foreground">This sends the document link to Google.</p></>}
                  <Button asChild className="tap press bg-brand w-full text-primary-foreground"><a href={url} target="_blank" rel="noopener noreferrer"><ExternalLink />Download PDF / Open Link</a></Button>
                </div>
                {google && <iframe title={`${title} — Google Docs Viewer`} src={`https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(url)}`} referrerPolicy="no-referrer" className="min-h-0 w-full flex-1 border-0" />}
              </div> : <TransformComponent wrapperStyle={{ width: "100%", height: "100%", touchAction: "none" }} contentStyle={{ width: "100%" }}>
                <div className="w-full p-2">
                  {hydrated && <PdfBoundary key={url} onError={() => setFailed(true)}><Suspense fallback={<p role="status" className="p-6 text-center text-muted-foreground">Loading document…</p>}><PdfDocument url={url} onError={() => setFailed(true)} /></Suspense></PdfBoundary>}
                </div>
              </TransformComponent>}
            </div>
          </>
        )}
      </TransformWrapper>
    </div>
  );
}
