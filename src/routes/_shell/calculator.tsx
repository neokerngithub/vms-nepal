import { createFileRoute } from "@tanstack/react-router";
import { Placeholder } from "../_shell";
export const Route = createFileRoute("/_shell/calculator")({
  head: () => ({ meta: [{ title: "Advanced Calculator — VMS" }, { name: "description", content: "VMS Advanced Calculator" }, { property: "og:title", content: "Advanced Calculator — VMS" }, { property: "og:description", content: "VMS Advanced Calculator" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => <Placeholder title="Advanced Calculator" text="Coming in a later phase." />,
});
