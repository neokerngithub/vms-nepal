import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/_authenticated/converter")({
  head: () => ({ meta: [{ title: "Converter — VMS" }, { name: "description", content: "VMS converter" }, { property: "og:title", content: "Converter — VMS" }, { property: "og:description", content: "VMS converter" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => null,
});
