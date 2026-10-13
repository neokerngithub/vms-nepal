import { createFileRoute } from "@tanstack/react-router";
import { Placeholder } from "../_shell";
export const Route = createFileRoute("/_shell/settings")({
  head: () => ({ meta: [{ title: "Settings — VMS" }, { name: "description", content: "VMS Settings" }, { property: "og:title", content: "Settings — VMS" }, { property: "og:description", content: "VMS Settings" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => <Placeholder title="Settings" text="Coming in a later phase." />,
});
