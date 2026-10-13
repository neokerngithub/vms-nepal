import { createFileRoute } from "@tanstack/react-router";
import { Placeholder } from "../_shell";
export const Route = createFileRoute("/_shell/rates")({
  head: () => ({ meta: [{ title: "Government Rates — VMS" }, { name: "description", content: "VMS Government Rates" }, { property: "og:title", content: "Government Rates — VMS" }, { property: "og:description", content: "VMS Government Rates" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => <Placeholder title="Government Rates" text="Coming in a later phase." />,
});
