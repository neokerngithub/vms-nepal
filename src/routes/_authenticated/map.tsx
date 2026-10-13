import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/_authenticated/map")({
  head: () => ({ meta: [{ title: "Map — VMS" }, { name: "description", content: "VMS map" }, { property: "og:title", content: "Map — VMS" }, { property: "og:description", content: "VMS map" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => null,
});
