import { useEffect } from "react";
import { ArrowLeft, Printer } from "lucide-react";
import { SLIDES } from "@/deck/slides";

/** Stacked 1920x1080 pages for the browser's Save-as-PDF dialog. */
export function PrintDeck() {
  useEffect(() => {
    const t = window.setTimeout(() => window.print(), 900);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div className="bg-white">
      <div className="print-toolbar fixed right-4 top-4 z-50 flex gap-2">
        <a
          href="/"
          className="flex items-center gap-2 rounded-full bg-burgundy-ink px-5 py-2.5 text-sm text-cream shadow-lg"
        >
          <ArrowLeft size={16} /> Back to deck
        </a>
        <button
          onClick={() => window.print()}
          className="flex items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-sm text-burgundy-ink shadow-lg"
        >
          <Printer size={16} /> Save as PDF
        </button>
      </div>
      {SLIDES.map((s, i) => {
        const PrintSlide = s.Component;
        return (
          <div key={s.id} className="print-page">
            <PrintSlide />
          </div>
        );
      })}
    </div>
  );
}
