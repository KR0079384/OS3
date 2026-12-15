import { useEffect, useState } from "react";

/**
 * Atmospheric background layer shared by pages.
 *
 * Renders a slowly drifting digital grid plus soft blue/cyan aurora orbs and an
 * SVG constellation of network nodes. Purely decorative (aria-hidden) and does
 * not intercept pointer events. Respects prefers-reduced-motion.
 */
import { motion } from "framer-motion";

const usePrefersReducedMotion = (): boolean => {
  const [reduced, setReduced] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mql.matches);
    update();
    mql.addEventListener?.("change", update);
    return () => mql.removeEventListener?.("change", update);
  }, []);

  return reduced;
};

interface AtmosphereProps {
  /** Aurora blob className + optional delay. */
  orbs?: Array<{ className: string; delay?: number }>;
  /** Number of constellation nodes to render. */
  nodes?: number;
  className?: string;
}

export const Atmosphere = ({
  orbs = [
    { className: "os3a-aurora -left-24 top-[-10%] h-[28rem] w-[28rem] bg-primary/15" },
    { className: "os3a-aurora -right-24 bottom-[-15%] h-[24rem] w-[24rem] bg-cyan-400/10" },
  ],
  nodes = 14,
  className = "",
}: AtmosphereProps) => {
  const reduced = usePrefersReducedMotion();

  // Deterministic pseudo-random layout so nodes don't shuffle on re-render.
  const points = Array.from({ length: nodes }, (_, i) => {
    const x = 8 + ((i * 61 + 13) % 84);
    const y = 10 + ((i * 37 + 29) % 80);
    const r = 1 + (i % 3);
    return { x, y, r, delay: (i % 7) * 0.7 };
  });

  // Build connections between nearby-ish nodes for a subtle network look.
  const links: Array<[number, number]> = [];
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const dx = points[i].x - points[j].x;
      const dy = points[i].y - points[j].y;
      if (dx * dx + dy * dy < 120 * 120) links.push([i, j]);
    }
  }

  return (
    <div
      aria-hidden="true"
      className={`os3a-atmosphere absolute inset-0 overflow-hidden pointer-events-none ${className}`}
    >
      <div className={`absolute inset-0 os3a-bggrid ${reduced ? "" : "os3a-bggrid--animated"}`} />

      {orbs.map((orb, i) => (
        <motion.div
          key={i}
          className={`os3a-aurora ${orb.className}`}
          animate={reduced ? undefined : { opacity: [0.5, 0.9, 0.5], scale: [1, 1.08, 1] }}
          transition={{ duration: 9, repeat: Infinity, delay: orb.delay ?? 0, ease: "easeInOut" }}
        />
      ))}

      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
        {links.map(([a, b], i) => (
          <line
            key={`l-${i}`}
            x1={points[a].x}
            y1={points[a].y}
            x2={points[b].x}
            y2={points[b].y}
          />
        ))}
        {points.map((p, i) => (
          <g key={`n-${i}`}>
            <circle cx={p.x} cy={p.y} r={p.r + 3} className="os3a-pulse-ring" opacity="0.4" />
            <circle cx={p.x} cy={p.y} r={p.r} />
          </g>
        ))}
      </svg>
    </div>
  );
};

export default Atmosphere;