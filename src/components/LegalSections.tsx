import { useEffect, useState } from "react";
import { Mail, Moon, Phone, Sun, X } from "lucide-react";
import { applyTheme, getTheme, type Theme } from "@/lib/theme";
import { Emblem } from "@/components/Emblem";

const card = "space-y-3 rounded-2xl border bg-card p-5";

const LEGAL: Record<string, { title: string; body: string[] }> = {
  terms: {
    title: "Terms of Service",
    body: [
      "# 1. Acceptance and Purpose",
      "By accessing or using the Valuation Management System (VMS), you agree to comply with these Terms of Service. VMS is a reference and calculation tool designed to assist with property valuation in Nepal. All figures, rates and records on the platform are indicative only and do not constitute or replace a formal, legally binding valuation report.",
      "# 2. User Roles and Dual Professional Recognition",
      "Guest Access: Unverified or guest users have read-only access to records, map pins, published rates and the calculation tools.",
      "NEC and DEAN Recognition: VMS recognises registered members of the Nepal Engineering Council (NEC) and the Diploma Engineers Association Nepal (DEAN) under an equal professional standard. Upon approval, members of either body receive the identical \"NEC / DEAN Verified\" badge, platform permissions and search filters.",
      "Verification Review: Submitting credentials does not automatically grant verified valuator privileges; all applications are subject to administrator review. Modifying your registration or credential details after approval automatically revokes your verified status until an administrator re-reviews and re-approves your profile.",
      "# 3. Data Integrity and Public Visibility",
      "Creator Responsibility: Users are solely responsible for the accuracy and legitimacy of the market rates and field entries they submit. Non-administrator contributions to government rates require administrator approval prior to publication.",
      "Public Visibility: Active field records, including map pins, property locations, valuation rates, remarks, the creator's display name and their verification badge, are visible to all signed-in users.",
      "Credential Privacy: Personal NEC and DEAN registration numbers are used strictly for internal verification and are never displayed publicly.",
      "# 4. Record Deletion and Data Retention",
      "Removing a record performs a soft deletion, immediately hiding the entry from public Records and Map views. Soft-deleted records are retained in an administrator-only Recycle Bin and the system database for audit trails, dispute resolution and regulatory compliance until restored or permanently purged by an administrator.",
      "# 5. Administrative Moderation",
      "Platform administrators reserve the right to approve or reject credential verification requests, publish or decline government rate submissions, investigate user reports, and hide, restore or remove any record or content deemed inaccurate, misleading or in violation of platform standards. All administrative moderation decisions are final within the application.",
    ],
  },
  privacy: {
    title: "Privacy Policy",
    body: [
      "# 1. Information We Collect",
      "Account & Profile Details: When you register, we store your name, email address and profile photo.",
      "Professional Credentials: If you apply for verification, we collect your affiliation type (NEC or DEAN), registration/membership number and passout year.",
      "Property & Location Data: We store property coordinates, rates, remarks and supporting documents you voluntarily submit. Live GPS location is accessed only while you actively use the map or the \"Use current location\" button, to help you pinpoint locations.",
      "# 2. Credential Privacy & Equal Treatment",
      "NEC and DEAN credentials are handled under identical privacy and verification standards. Your registration or membership number is strictly confidential, visible only to you and platform administrators for verification, and is never displayed in public records or the creator directory.",
      "# 3. Public Visibility of Records & Documents",
      "Active Records: Valuation entries you create, including property coordinates, rates, remarks, your display name and your verification badge, are visible to all signed-in users.",
      "Government Rate Documents: Uploaded rate documents are stored with strict access controls during review and remain hidden from the published library until approved by an administrator.",
      "# 4. Data Retention, Soft Deletion & Audit Logs",
      "When you delete a valuation record, it is immediately soft-deleted, removing it from public Records and Map views, while remaining in an administrator-only Recycle Bin. Soft-deleted entries and associated audit logs are retained for dispute resolution, system integrity and administrative review until restored or permanently purged by an administrator.",
      "# 5. Data Protection & Your Rights",
      "We do not sell, rent or trade your personal information to third parties. To request access to, correction of, or information about your personal data, contact us at vms.app.nepal@gmail.com.",
    ],
  },
  about: {
    title: "About VMS",
    body: [
      "VMS Nepal is a digital valuation toolkit built for Nepal's registered engineers, land valuators and real estate professionals. It bridges regional land measurement systems with map-based field records to streamline assessments and valuation workflows across the country.",
      "# Key Capabilities",
      "Precision Land Unit Conversion: Convert and combine land measurements across the Terai (Bigha-Kattha-Dhur-Kanwa) and Hilly (Ropani-Aana-Paisa-Daam) systems, alongside standard metric and imperial units.",
      "Valuation Calculations: Compute Fair Market Value (FMV) and Distress Value from government and market rates.",
      "Verified Field Mapping: Pinpoint property locations on an interactive map, log real-world market rates, and reference field records submitted by peers.",
      "Government Rate Library: Access, upload and share government rate documents in a central, administrator-verified library.",
      "# Built for NEC & DEAN Professionals",
      "VMS is designed for members of both the Nepal Engineering Council (NEC) and the Diploma Engineers Association Nepal (DEAN), recognising both credentials equally under a unified verification standard to foster a trusted, collaborative valuation community.",
    ],
  },
};

export function LegalSections() {
  const [theme, setTheme] = useState<Theme>("dark");
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => setTheme(getTheme()), []);
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const prevRootOverflow = root.style.overflow;
    const prevRootOverscroll = root.style.overscrollBehavior;
    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyOverscroll = document.body.style.overscrollBehavior;
    root.style.overflow = "hidden";
    root.style.overscrollBehavior = "none";
    document.body.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";
    return () => {
      root.style.overflow = prevRootOverflow;
      root.style.overscrollBehavior = prevRootOverscroll;
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.overscrollBehavior = prevBodyOverscroll;
    };
  }, [open]);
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
          <li>Verified valuators and administrators can contribute government rates (non-admin submissions are reviewed by an admin), and anyone signed in can report inaccurate records with a short description.</li>
        </ul>
      </section>

      <section className={card}>
        <h2 className="font-semibold">Legal</h2>
        <div className="grid grid-cols-3 gap-2">
          {Object.entries(LEGAL).map(([k, v]) => (
            <button key={k} onClick={() => setOpen(k)} className="press tap whitespace-nowrap rounded-xl border px-1 text-[11px] font-medium">{v.title}</button>
          ))}
        </div>
      </section>

      <p className="pt-1 text-center text-xs text-muted-foreground">VMS V2.0 (Build 2026.11)</p>

      {doc && (
        <>
          <div className="fixed inset-0 z-40 touch-none overscroll-none bg-overlay" onClick={() => setOpen(null)} />
          <div role="dialog" aria-modal="true" aria-label={doc.title} className="fixed inset-x-3 top-16 bottom-20 z-50 mx-auto flex max-w-xl flex-col overscroll-contain rounded-2xl border bg-card">
            <div className="flex items-center justify-between border-b p-4">
              <h2 className="text-lg font-semibold">{doc.title}</h2>
              <button aria-label="Close" onClick={() => setOpen(null)} className="tap flex items-center justify-center"><X /></button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto overscroll-none p-4 text-sm leading-relaxed text-muted-foreground">
              {open === "about" && <div className="flex justify-center pb-2"><Emblem size={56} /></div>}
              {doc.body.map((p, i) => p.startsWith("# ") ? <h3 key={i} className="pt-2 font-semibold text-foreground">{p.slice(2)}</h3> : <p key={i}>{p}</p>)}
            </div>
          </div>
        </>
      )}
    </>
  );
}
