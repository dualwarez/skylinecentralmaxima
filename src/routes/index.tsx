import { createFileRoute } from "@tanstack/react-router";
import { Deck } from "@/deck/Deck";
import { PrintDeck } from "@/deck/PrintDeck";

type Search = { slide?: number; print?: boolean };

export const Route = createFileRoute("/")({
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
        title: "Central Maxima — Live the Upgrade | Shil–Mumbra Residential & Retail",
      },
      {
        name: "description",
        content:
          "A cinematic presentation of Central Maxima — 1 & 2 BHK residences and retail spaces at the Shil–Thane crossroads, Shilphata, Navi Mumbai. RERA certificate approved.",
      },
      { property: "og:title", content: "Central Maxima — Live the Upgrade" },
      {
        property: "og:description",
        content:
          "Premium 1 & 2 BHK homes and retail spaces at the Shil–Thane crossroads, Shilphata, Navi Mumbai. RERA certificate approved.",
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
