import vmsLogoDark from "@/assets/vms-logo-dark.png.asset.json";
import vmsLogoLight from "@/assets/vms-logo-light.png.asset.json";

function fallbackToLocalIcon(e: React.SyntheticEvent<HTMLImageElement>) {
  const img = e.currentTarget;
  if (!img.dataset["fallback"]) {
    img.dataset["fallback"] = "1";
    img.src = "/icons/icon-192.png";
  }
}

export function Emblem({ size = 64, className = "" }: { size?: number; className?: string }) {
  return (
    <span className={`inline-flex shrink-0 items-center justify-center select-none ${className}`} style={{ height: size }}>
      <img src={vmsLogoDark.url} onError={fallbackToLocalIcon} alt="VMS Nepal" className="hidden h-full w-auto object-contain dark:block" draggable={false} />
      <img src={vmsLogoLight.url} onError={fallbackToLocalIcon} alt="VMS Nepal" className="block h-full w-auto object-contain dark:hidden" draggable={false} />
    </span>
  );
}
