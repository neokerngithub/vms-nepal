import { useEffect, useState } from "react";
import { BadgeCheck } from "lucide-react";

export function VerifiedBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-verified px-3 py-1 text-xs text-verified">
      <BadgeCheck className="h-4 w-4" />NEC / DEAN Verified
    </span>
  );
}

export function Avatar({ url, name, size = 44 }: { url?: string | null | undefined; name?: string | null | undefined; size?: number }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => { setBroken(false); }, [url]);
  const initial = (name || "?").charAt(0).toUpperCase();
  return url && !broken ? (
    <img src={url} alt={name ?? "Avatar"} onError={() => setBroken(true)} className="rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span className="bg-brand flex items-center justify-center rounded-full font-semibold text-primary-foreground" style={{ width: size, height: size }}>{initial}</span>
  );
}
