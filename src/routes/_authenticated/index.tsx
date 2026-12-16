import { createFileRoute } from "@tanstack/react-router";
import { CrmApp } from "@/crm/CrmApp";

export const Route = createFileRoute("/_authenticated/")({
  component: CrmApp,
  head: () => ({ meta: [
    { title: "Central Maxima CRM — Unit Bookings" },
    { name: "description", content: "Easy unit booking, staff roles and admin controls for the Central Maxima sales team." },
    { property: "og:title", content: "Central Maxima CRM" },
    { property: "og:description", content: "A simple, secure unit-booking workspace for the Central Maxima team." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
});
