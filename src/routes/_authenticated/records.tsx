import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/_authenticated/records")({
  head: () => ({ meta: [{ title: "Records — VMS" }, { name: "description", content: "VMS records" }, { property: "og:title", content: "Records — VMS" }, { property: "og:description", content: "VMS records" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => null,
});
