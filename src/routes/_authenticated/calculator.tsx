import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/_authenticated/calculator")({
  head: () => ({ meta: [{ title: "Advanced Calculator — VMS" }, { name: "description", content: "Fair market and distress value calculator" }, { property: "og:title", content: "Advanced Calculator — VMS" }, { property: "og:description", content: "Fair market and distress value calculator" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => null,
});

