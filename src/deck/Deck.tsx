import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileDown,
  Grid3X3,
  Pause,
  Play,
  Maximize,
  X,
} from "lucide-react";
import { ScaledSlide, useFitScale } from "@/deck/ScaledSlide";
import { SLIDES } from "@/deck/slides";
import { exportPptx } from "@/deck/pptx";

const AUTOPLAY_MS = 7000;

export function Deck({ initialSlide = 0 }: { initialSlide?: number }) {
  const fit = useFitScale();
  const [index, setIndex] = useState(() =>
    Math.min(Math.max(initialSlide, 0), SLIDES.length - 1),
  );
  const [presenting, setPresenting] = useState(false);
  const [grid, setGrid] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [chromeVisible, setChromeVisible] = useState(true);
  const touch = useRef({ x: 0, y: 0 });

  const go = useCallback((i: number) => {
    setIndex((prev) => {
      if (i < 0) return SLIDES.length - 1;
      if (i >= SLIDES.length) return 0;
      return i;
    });
  }, []);

  /* URL + tab title stay in sync with the visible slide */
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("slide", String(index + 1));
    window.history.replaceState(null, "", url);
    document.title = `${index + 1}/${SLIDES.length} — ${SLIDES[index]?.title ?? "Central Maxima"}`;
  }, [index]);

  /* keyboard navigation */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") {
        e.preventDefault();
        go(index + 1);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        go(index - 1);
      } else if (e.key === "Home") {
        go(0);
      } else if (e.key === "End") {
        go(SLIDES.length - 1);
      } else if (e.key.toLowerCase() === "g") {
        setGrid((g) => !g);
      } else if (e.key === "Escape") {
        setGrid(false);
        if (document.fullscreenElement) void document.exitFullscreen();
      } else if (e.key === "F5") {
        e.preventDefault();
        void togglePresent();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, go]);

  /* fullscreen present mode */
  useEffect(() => {
    const onFs = () => {
      if (!document.fullscreenElement) setPresenting(false);
    };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const togglePresent = async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      setPresenting(false);
    } else {
      await document.documentElement.requestFullscreen();
      setPresenting(true);
      setPlaying(false);
    }
  };

  /* auto-play like a film */
  useEffect(() => {
    if (!playing || grid) return;
    const t = window.setTimeout(() => go(index + 1), index === 0 ? 9000 : AUTOPLAY_MS);
    return () => window.clearTimeout(t);
  }, [playing, grid, index, go]);

  /* auto-hide cursor + chrome while presenting */
  useEffect(() => {
    if (!presenting) {
      setChromeVisible(true);
      return;
    }
    let t = 0;
    const wake = () => {
      setChromeVisible(true);
      window.clearTimeout(t);
      t = window.setTimeout(() => setChromeVisible(false), 2800);
    };
    wake();
    window.addEventListener("mousemove", wake);
    window.addEventListener("keydown", wake);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("mousemove", wake);
      window.removeEventListener("keydown", wake);
    };
  }, [presenting]);

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    touch.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - touch.current.x;
    const dy = t.clientY - touch.current.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      go(dx < 0 ? index + 1 : index - 1);
    }
  };

  const onDownloadPptx = async () => {
    setExporting(true);
    try {
      const blob = await exportPptx();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "Central-Maxima-Presentation.pptx";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("PPTX export failed", err);
    } finally {
      setExporting(false);
    }
  };

  const chromeOpacity = presenting && !chromeVisible ? "opacity-0" : "opacity-100";
  const ActiveSlide = SLIDES[index]?.Component;

  return (
    <div
      className={`deck-viewport ${presenting ? "deck-presenting" : ""}`}
      style={{ cursor: presenting && !chromeVisible ? "none" : undefined }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {/* progress bar */}
      <div className={`deck-autohide absolute left-0 right-0 top-0 z-40 h-[3px] bg-cream/10 ${chromeOpacity} transition-opacity duration-500`}>
        <div
          className="h-full bg-gradient-to-r from-gold to-gold-bright transition-all duration-700 ease-out"
          style={{ width: `${((index + 1) / SLIDES.length) * 100}%` }}
        />
      </div>

      {/* slide */}
      <div className="absolute inset-0 z-10">
        <ScaledSlide key={index} scale={fit}>
          {ActiveSlide ? <ActiveSlide /> : null}
        </ScaledSlide>
      </div>

      {/* side arrows */}
      <button
        aria-label="Previous slide"
        onClick={() => go(index - 1)}
        className={`deck-autohide deck-chrome-btn absolute left-4 top-1/2 z-30 -translate-y-1/2 rounded-full p-3 ${chromeOpacity} transition-opacity duration-500`}
      >
        <ChevronLeft size={30} strokeWidth={1.4} />
      </button>
      <button
        aria-label="Next slide"
        onClick={() => go(index + 1)}
        className={`deck-autohide deck-chrome-btn absolute right-4 top-1/2 z-30 -translate-y-1/2 rounded-full p-3 ${chromeOpacity} transition-opacity duration-500`}
      >
        <ChevronRight size={30} strokeWidth={1.4} />
      </button>

      {/* toolbar */}
      <div
        className={`deck-autohide absolute right-5 top-5 z-40 flex items-center gap-1.5 rounded-full border border-gold/25 bg-burgundy-ink/70 px-2 py-1.5 backdrop-blur-md ${chromeOpacity} transition-opacity duration-500`}
      >
        <button
          aria-label="Grid overview"
          title="Grid overview (G)"
          onClick={() => setGrid((g) => !g)}
          className="deck-chrome-btn rounded-full p-2.5"
        >
          {grid ? <X size={19} strokeWidth={1.6} /> : <Grid3X3 size={19} strokeWidth={1.6} />}
        </button>
        <button
          aria-label={playing ? "Pause auto-play" : "Play auto-play"}
          title="Auto-play"
          onClick={() => setPlaying((p) => !p)}
          className="deck-chrome-btn rounded-full p-2.5"
        >
          {playing ? <Pause size={19} strokeWidth={1.6} /> : <Play size={19} strokeWidth={1.6} />}
        </button>
        <button
          aria-label="Present fullscreen"
          title="Present (F5)"
          onClick={() => void togglePresent()}
          className="deck-chrome-btn rounded-full p-2.5"
        >
          <Maximize size={19} strokeWidth={1.6} />
        </button>
        <span className="mx-0.5 h-5 w-px bg-gold/30" />
        <button
          aria-label="Download PDF"
          title="Download PDF"
          onClick={() => window.open("/?print=1", "_blank")}
          className="deck-chrome-btn rounded-full p-2.5"
        >
          <FileDown size={19} strokeWidth={1.6} />
        </button>
        <button
          aria-label="Download PPTX"
          title="Download PPTX"
          onClick={() => void onDownloadPptx()}
          disabled={exporting}
          className="deck-chrome-btn rounded-full p-2.5 disabled:opacity-40"
        >
          <Download size={19} strokeWidth={1.6} className={exporting ? "animate-pulse" : ""} />
        </button>
      </div>

      {/* counter + dots */}
      <div
        className={`deck-autohide absolute bottom-6 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-full border border-gold/25 bg-burgundy-ink/70 px-6 py-2.5 backdrop-blur-md ${chromeOpacity} transition-opacity duration-500`}
      >
        {SLIDES.map((s, i) => (
          <button
            key={s.id}
            aria-label={`Go to slide ${i + 1}`}
            onClick={() => go(i)}
            className="p-1"
          >
            <span
              className={`block h-2 w-2 rounded-full transition-all duration-300 ${
                i === index ? "scale-125 bg-gold" : "bg-cream/30 hover:bg-cream/60"
              }`}
            />
          </button>
        ))}
        <span className="slide-page ml-2 text-cream/70">
          {String(index + 1).padStart(2, "0")} / {SLIDES.length}
        </span>
      </div>

      {/* grid overview */}
      {grid && (
        <div className="no-scrollbar absolute inset-0 z-50 overflow-y-auto bg-burgundy-ink/95 backdrop-blur-xl">
          <div className="mx-auto flex max-w-[1500px] flex-wrap items-start justify-center gap-6 px-8 py-20">
            {SLIDES.map((s, i) => {
              const ThumbnailSlide = s.Component;
              return (
                <button
                  key={s.id}
                  onClick={() => {
                    go(i);
                    setGrid(false);
                  }}
                  className="group flex w-[260px] flex-col items-center gap-3"
                >
                  <div
                    className={`thumb-outer transition-all duration-300 ${
                      i === index ? "ring-2 ring-gold" : "group-hover:ring-1 group-hover:ring-gold/50"
                    }`}
                  >
                    <div className="thumb-inner"><ThumbnailSlide /></div>
                  </div>
                  <span className="slide-chrome text-cream/70 group-hover:text-gold-bright">
                    {String(i + 1).padStart(2, "0")} · {s.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
