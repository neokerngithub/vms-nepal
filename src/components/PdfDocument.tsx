import { useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

// Keep pdfjs-dist aligned with react-pdf's dependency so the bundled worker matches.
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export default function PdfDocument({ url, onError }: { url: string; onError: () => void }) {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [pages, setPages] = useState(0);

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.floor(entry.contentRect.width));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={container} className="w-full space-y-2">
      <Document file={url} suspense={false} onLoadSuccess={({ numPages }) => setPages(numPages)} onLoadError={onError} onSourceError={onError}
        loading={<p role="status" className="p-6 text-center text-muted-foreground">Loading document…</p>}
        error={<p role="status" className="p-6 text-center text-muted-foreground">Opening alternative viewing options…</p>}>
        {width > 0 && Array.from({ length: pages }, (_, i) => (
          <Page key={i + 1} pageNumber={i + 1} width={width} renderTextLayer={false} renderAnnotationLayer={false}
            onRenderError={onError} className="mb-2" loading={<p className="p-4 text-center text-muted-foreground">Loading page {i + 1}…</p>} />
        ))}
      </Document>
    </div>
  );
}