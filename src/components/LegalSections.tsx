import { useEffect, useState } from "react";
import { Mail, Moon, Phone, Sun, X } from "lucide-react";
import { applyTheme, getTheme, type Theme } from "@/lib/theme";

const card = "space-y-3 rounded-2xl border bg-card p-5";

const LEGAL: Record<string, { title: string; body: string[] }> = {
  terms: {
    title: "Terms of Service",
    body: [
      "VMS (Valuation Management System) is a reference tool for property valuation in Nepal. Figures and records are indicative and do not replace a formal valuation report.",
      "Dual professional recognition: VMS recognises members of the Nepal Engineering Council (NEC) and the Diploma Engineers Association Nepal (DEAN) as equal standards. Both receive the same \"NEC / DEAN Verified\" badge, permissions and filters.",
      "Public record visibility: active field records, their map pins, locations, rates, remarks and the creator's display name and verification badge are visible to every signed-in user. NEC / DEAN numbers are never shown publicly.",
      "Soft deletion and retention: removed records are hidden from the app but kept in our database for audit and dispute purposes. They are not permanently erased.",
      "Administrative moderation: administrators may approve or reject verification requests, publish or reject government rate contributions, review reports, and hide any record or content that is inaccurate or misused. Their decisions are final within the app.",
      "Changing your registration details revokes verification until an administrator reviews them again.",
    ],
  },
  privacy: {
    title: "Privacy Policy",
    body: [
      "We store your email, name, photo and, if you submit them, your NEC or DEAN type, registration number and passout year.",
      "NEC and DEAN numbers are treated the same way: private, visible only to you and administrators, and used only for verification.",
      "Records you create are public to signed-in users with your display name and badge. Removed records are soft-deleted and kept for audit.",
      "Uploaded rate documents are visible to signed-in users once published by an administrator.",
      "Contact vms.app.nepal@gmail.com to request access to or correction of your data.",
    ],
  },
  about: {
    title: "About VMS",
    body: [
      "VMS Nepal helps engineers and valuators convert land units, calculate fair market and distress values, record field rates on a map, and share government rate documents.",
      "Built for NEC and DEAN professionals alike, with equal recognition for both.",
      "Version 1.5.0 (Build 2026.10).",
    ],
  },
};

export function LegalSections() {
  const [theme, setTheme] = useState<Theme>("dark");
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => setTheme(getTheme()), []);
  const pick = (t: Theme) => { setTheme(t); applyTheme(t); };
  const doc = open ? LEGAL[open] : null;

  return (
    <>
      <section className={card}>
        <h2 className="font-semibold">App Preferences</h2>
        <div className="grid grid-cols-2 gap-2">
          {([["dark", Moon, "Dark"], ["light", Sun, "Light"]] as const).map(([t, Icon, label]) => (
            <button key={t} onClick={() => pick(t)} className={`press tap flex items-center justify-center gap-2 rounded-xl border font-medium ${theme === t ? "bg-brand text-primary-foreground" : ""}`}>
              <Icon className="h-4 w-4" />{label}
            </button>
          ))}
        </div>
      </section>

      <section className={card}>
        <h2 className="font-semibold">Support & Contact</h2>
        <a href="mailto:vms.app.nepal@gmail.com" className="tap flex items-center gap-3"><Mail className="h-5 w-5 text-verified" />vms.app.nepal@gmail.com</a>
        <a href="https://wa.me/9779852059599" target="_blank" rel="noreferrer" className="tap flex items-center gap-3"><Phone className="h-5 w-5 text-verified" />+977-9852059599 (Phone / WhatsApp)</a>
      </section>

      <section className={card}>
        <h2 className="font-semibold">Permissions & Reporting</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          <li><strong className="text-foreground">Guest:</strong> view records, map pins, converters and published rates.</li>
          <li><strong className="text-foreground">Valuator:</strong> create, edit and manage your own records.</li>
          <li><strong className="text-foreground">Admin:</strong> moderate all content, approve NEC / DEAN verification, publish rates.</li>
          <li>Anyone signed in can contribute rates (reviewed by an admin) and report inaccurate records with a short description.</li>
        </ul>
      </section>

      <section className={card}>
        <h2 className="font-semibold">Legal</h2>
        <div className="grid grid-cols-3 gap-2">
          {Object.entries(LEGAL).map(([k, v]) => (
            <button key={k} onClick={() => setOpen(k)} className="press tap rounded-xl border px-2 text-sm font-medium">{v.title}</button>
          ))}
        </div>
      </section>

      {doc && (
        <>
          <div className="fixed inset-0 z-40 bg-overlay" onClick={() => setOpen(null)} />
          <div role="dialog" aria-label={doc.title} className="fixed inset-x-3 top-16 bottom-20 z-50 mx-auto flex max-w-xl flex-col rounded-2xl border bg-card">
            <div className="flex items-center justify-between border-b p-4">
              <h2 className="text-lg font-semibold">{doc.title}</h2>
              <button aria-label="Close" onClick={() => setOpen(null)} className="tap flex items-center justify-center"><X /></button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm leading-relaxed text-muted-foreground">
              {doc.body.map((p, i) => <p key={i}>{p}</p>)}
            </div>
          </div>
        </>
      )}
    </>
  );
}
