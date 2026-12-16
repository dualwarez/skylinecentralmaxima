import { createFileRoute } from "@tanstack/react-router";
import { Deck } from "@/deck/Deck";
import { PrintDeck } from "@/deck/PrintDeck";

type Search = { slide?: number; print?: boolean };

export const Route = createFileRoute("/_authenticated/presentation")({
  validateSearch: (search: Record<string, unknown>): Search => {
    const n = search["slide"] ? Number(search["slide"]) : undefined;
    const print = search["print"] ? true : undefined;
    return {
      ...(n !== undefined && { slide: n }),
      ...(print !== undefined && { print }),
    };
  },
  component: Index,
  head: () => ({
    meta: [
      {
        title: "Central Maxima — Skyline Presentation | Shilphata",
      },
      {
        name: "description",
        content:
          "Skyline presents Central Maxima in Shilphata: 1RK, 1 & 2 BHK homes, retail, connectivity and developer discussion pricing.",
      },
      { property: "og:title", content: "Central Maxima — Live the Upgrade" },
      {
        property: "og:description",
        content:
          "Discover Central Maxima in Shilphata: 1RK, 1 & 2 BHK homes, retail spaces and developer discussion pricing, presented by Skyline.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function Index() {
  const { print, slide } = Route.useSearch();
  if (print) return <PrintDeck />;
  return <Deck initialSlide={(slide ?? 1) - 1} />;
}
