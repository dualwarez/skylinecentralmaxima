import { useEffect, useRef, useState, type ReactNode } from "react";

/** Fixed 1920x1080 slide scaled to fit the viewport. */
export function ScaledSlide({
  children,
  scale,
  className = "",
  animate = true,
}: {
  children: ReactNode;
  scale: number;
  className?: string;
  animate?: boolean;
}) {
  return (
    <div
      className={`slide-wrapper ${animate ? "slide-enter" : ""} ${className}`}
      style={{ ["--scale" as string]: scale }}
    >
      {children}
    </div>
  );
}

/** Measures the viewport and returns the fit scale for a 1920x1080 slide. */
export function useFitScale() {
  const [scale, setScale] = useState(0.4);
  useEffect(() => {
    const update = () => {
      const s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
      setScale(s);
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return scale;
}

/** Counts up to `target` once, when the owning slide mounts. */
export function useCountUp(target: number, duration = 1400, delay = 400) {
  const [value, setValue] = useState(0);
  const raf = useRef(0);
  useEffect(() => {
    let start = 0;
    const timer = window.setTimeout(() => {
      const step = (t: number) => {
        if (!start) start = t;
        const k = Math.min(1, (t - start) / duration);
        const eased = 1 - Math.pow(1 - k, 3);
        setValue(Math.round(eased * target));
        if (k < 1) raf.current = requestAnimationFrame(step);
      };
      raf.current = requestAnimationFrame(step);
    }, delay);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf.current);
    };
  }, [target, duration, delay]);
  return value;
}
