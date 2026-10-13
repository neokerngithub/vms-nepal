import { createFileRoute } from "@tanstack/react-router";
import { Placeholder } from "../_shell";
export const Route = createFileRoute("/_shell/admin")({
  head: () => ({ meta: [{ title: "Admin Console — VMS" }, { name: "description", content: "VMS Admin Console" }, { property: "og:title", content: "Admin Console — VMS" }, { property: "og:description", content: "VMS Admin Console" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => <Placeholder title="Admin Console" text="Coming in a later phase." />,
});
