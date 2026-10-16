import { useEffect, useRef, useState } from "react";
import { TransformComponent, TransformWrapper } from "react-zoom-pan-pinch";
import { ExternalLink, Minus, Plus, RotateCcw, X } from "lucide-react";

/** Full-height viewer: renders PDFs with pdf.js onto canvases; pan, pinch and +/-/reset zoom. */
export function DocViewer({ url, title, onClose }: { url: string; title: string; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ok" | "fail">("loading");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
        const doc = await pdfjs.getDocument({ url }).promise;
        const el = box.current!;
        el.innerHTML = "";
        for (let i = 1; i <= doc.numPages && !cancelled; i++) {
          const page = await doc.getPage(i);
          const vp = page.getViewport({ scale: 2 });
          const c = document.createElement("canvas");
          c.width = vp.width; c.height = vp.height;
          c.style.width = "100%"; c.style.marginBottom = "8px"; c.style.background = "white";
          el.appendChild(c);
          await page.render({ canvas: c, canvasContext: c.getContext("2d")!, viewport: vp }).promise;
        }
        if (!cancelled) setState("ok");
      } catch {
        if (!cancelled) setState("fail");
      }
    })();
    return () => { cancelled = true; };
  }, [url]);

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-background">
      <TransformWrapper minScale={0.5} maxScale={6} doubleClick={{ mode: "zoomIn" }}>
        {({ zoomIn, zoomOut, resetTransform }) => (
          <>
            <header className="flex h-16 items-center gap-1 border-b px-2">
              <button aria-label="Close" onClick={onClose} className="tap press flex items-center justify-center rounded-xl"><X /></button>
              <h2 className="min-w-0 flex-1 truncate font-semibold">{title}</h2>
              <button aria-label="Zoom out" onClick={() => zoomOut()} className="tap press flex items-center justify-center rounded-xl"><Minus /></button>
              <button aria-label="Zoom in" onClick={() => zoomIn()} className="tap press flex items-center justify-center rounded-xl"><Plus /></button>
              <button aria-label="Reset zoom" onClick={() => resetTransform()} className="tap press flex items-center justify-center rounded-xl"><RotateCcw /></button>
            </header>
            <div className="relative flex-1 overflow-hidden">
              {state === "fail" ? (
                <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-muted-foreground">
                  <p>This document can't be shown inside the app.</p>
                  <a href={url} target="_blank" rel="noreferrer" className="press tap inline-flex items-center gap-2 rounded-xl border px-4 font-medium text-foreground">
                    <ExternalLink className="h-4 w-4" />Open in new tab
                  </a>
                </div>
              ) : (
                <TransformComponent wrapperStyle={{ width: "100%", height: "100%" }} contentStyle={{ width: "100%" }}>
                  <div className="w-full p-2">
                    {state === "loading" && <p className="p-6 text-center text-muted-foreground">Loading document…</p>}
                    <div ref={box} />
                  </div>
                </TransformComponent>
              )}
            </div>
          </>
        )}
      </TransformWrapper>
    </div>
  );
}
