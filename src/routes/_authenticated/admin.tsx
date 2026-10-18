import { createFileRoute } from "@tanstack/react-router";
import { AdminConsole } from "@/components/admin/AdminConsole";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [
    { title: "Administrative Oversight — VMS Nepal" },
    { name: "description", content: "Administrator dashboard, NEC and DEAN verification, record reports, government rate approvals, audit history, and recycle bin." },
    { property: "og:title", content: "Administrative Oversight — VMS Nepal" },
    { property: "og:description", content: "Review land valuation activity, moderate contributions, and manage the VMS Nepal recycle bin." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AdminConsole,
});
