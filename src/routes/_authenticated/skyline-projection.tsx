import { createFileRoute } from "@tanstack/react-router";
import { ProjectionReport } from "@/projection/ProjectionReport";

export const Route = createFileRoute("/_authenticated/skyline-projection")({
  component: ProjectionReport,
  head: () => ({
    meta: [
      { title: "Skyline Projection — Residential Sales & Profitability" },
      { name: "description", content: "Skyline's consolidated 12-month residential inventory, sourcing mix, team cost and conditional profitability report." },
      { property: "og:title", content: "Skyline Projection — Annual Business Report" },
      { property: "og:description", content: "A working residential sales projection with phased payroll, channel partner scenarios and a live profit calculator." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});
