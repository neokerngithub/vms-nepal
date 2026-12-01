import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { meQueryKey, useMe } from "@/lib/auth";
import { Avatar, VerifiedBadge } from "@/components/VerifiedBadge";
import { LegalSections } from "@/components/LegalSections";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Settings — VMS" }, { name: "description", content: "Profile and professional verification" }, { property: "og:title", content: "Settings — VMS" }, { property: "og:description", content: "Profile and professional verification" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: SettingsPage,
});

const field = "tap w-full rounded-xl border bg-background px-4 placeholder:text-muted-foreground";

function SettingsPage() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const p = me?.profile;
  const [fullName, setFullName] = useState("");
  const [vType, setVType] = useState<"NEC" | "DEAN" | "">("");
  const [reg, setReg] = useState("");
  const [year, setYear] = useState("");
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (!p) return;
    setFullName(p.full_name); setVType(p.verification_type ?? ""); setReg(p.registration_number ?? ""); setYear(p.passout_year?.toString() ?? "");
  }, [p]);

  if (!me || !p) return null;

  async function uploadAvatar(file: File) {
    const path = `${me!.user.id}/avatar-${Date.now()}.jpg`;
    let blob: Blob;
    try { blob = await compressAvatar(file); } catch { return setNote("Could not read that image."); }
    const up = await supabase.storage.from("avatars").upload(path, blob, { upsert: true, contentType: "image/jpeg" });
    if (up.error) return setNote(up.error.message);
    const { data } = await supabase.storage.from("avatars").createSignedUrl(path, 60 * 60 * 24 * 365);
    await supabase.from("profiles").update({ avatar_url: data?.signedUrl ?? null }).eq("id", me!.user.id);
    qc.invalidateQueries({ queryKey: meQueryKey });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setNote(null);
    const { error } = await supabase.from("profiles").update({
      full_name: fullName,
      verification_type: vType || null,
      registration_number: reg.trim() || null,
      passout_year: year ? Number(year) : null,
    }).eq("id", me!.user.id);
    setSaving(false);
    setNote(error ? error.message : "Saved.");
    qc.invalidateQueries({ queryKey: meQueryKey });
  }

  return (
    <div className="mx-auto max-w-xl space-y-3 px-4 py-2">
      <form onSubmit={save} className="space-y-3 rounded-2xl border bg-card px-4 py-3">
        <h2 className="font-semibold">Profile</h2>
        <div className="flex items-center gap-4">
          <Avatar url={p.avatar_url} name={p.full_name || me.user.email} size={64} />
          <label className="press tap inline-flex cursor-pointer items-center rounded-xl border px-4 text-sm font-medium">
            Change photo
            <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadAvatar(e.target.files[0])} />
          </label>
        </div>
        {p.verification_status === "verified" && <VerifiedBadge />}

        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">Full Name</span>
          <input className={field} value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g. Ram Bahadur Sharma" />
        </label>

        <div className="rounded-xl border border-verified/40 p-4 text-sm text-muted-foreground">
          <strong className="text-foreground">Professional Verification</strong> - Submit your Nepal Engineering Council (NEC) number or Diploma Engineers Association Nepal (DEAN) number to request verified valuator status. NEC/DEAN numbers are private and reviewed by an administrator.
        </div>

        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">Verification Type</span>
          <select className={field} value={vType} onChange={(e) => setVType(e.target.value as "NEC" | "DEAN" | "")}>
            <option value="">Select…</option>
            <option value="NEC">NEC</option>
            <option value="DEAN">DEAN</option>
          </select>
        </label>
        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">Registration / Membership Number</span>
          <input className={field} value={reg} onChange={(e) => setReg(e.target.value)} placeholder="e.g. 12345 'A' Civil" />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">Passout Year</span>
          <input className={field} inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="e.g. 2075" />
        </label>

        {p.verification_status === "pending_approval" && (
          <p className="rounded-xl bg-secondary p-3 text-sm">*Verification in review: Your verification request has been submitted. Our administrator will review your information.</p>
        )}
        {p.verification_status === "rejected" && (
          <p className="rounded-xl bg-secondary p-3 text-sm text-destructive">Your last verification request was not approved. Update your details to submit again.</p>
        )}

        <button disabled={saving} className="bg-brand press tap w-full rounded-xl font-semibold text-primary-foreground disabled:opacity-60">Save profile</button>
        {note && <p className="text-center text-sm text-muted-foreground">{note}</p>}
      </form>
      <LegalSections />
    </div>
  );
}

async function compressAvatar(file: File, size = 400): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.min(size, s);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("compress"))), "image/jpeg", 0.82));
}
