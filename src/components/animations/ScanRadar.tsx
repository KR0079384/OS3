import { motion, useReducedMotion } from "framer-motion";

interface ScanRadarProps {
  /** Optional phase text shown beneath the radar. */
  label?: string;
  /** Number of orbiting ping nodes. */
  pings?: number;
}

/**
 * Decorative scanning radar used while a real scan is in flight.
 * Contains a rotating sweep, a static orbit ring, and ping dots. All motion is
 * disabled under prefers-reduced-motion.
 */
export const ScanRadar = ({ label, pings = 8 }: ScanRadarProps) => {
  const reduced = useReducedMotion();

  const pingPositions = Array.from({ length: pings }, (_, i) => ({
    top: `${22 + ((i * 37) % 56)}%`,
    left: `${22 + ((i * 53) % 56)}%`,
    delay: i * 0.4,
  }));

  return (
    <div className="relative flex h-56 items-center justify-center">
      {/* Orbit rings */}
      <div className="absolute h-52 w-52 rounded-full border border-primary/25" />
      <div className="absolute h-40 w-40 rounded-full border border-primary/15" />

      {/* Rotating sweep (CSS conic gradient) */}
      <div
        className={`os3a-radar-sweep absolute h-52 w-52 rounded-full ${
          reduced ? "hidden" : ""
        }`}
      />

      {/* Center dot */}
      <div className="absolute h-2 w-2 rounded-full bg-primary shadow-[0_0_12px_#39ff88]" />

      {/* Ping nodes */}
      {pingPositions.map((p, i) => (
        <motion.span
          key={i}
          className="absolute h-1.5 w-1.5 rounded-full bg-neon-green"
          style={{ top: p.top, left: p.left }}
          animate={reduced ? undefined : { scale: [1, 1.8, 1], opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 2, repeat: Infinity, delay: p.delay }}
        />
      ))}

      {label && (
        <div className="absolute -bottom-1 text-[10px] uppercase tracking-widest text-muted-foreground">
          {label}
        </div>
      )}
    </div>
  );
};

export default ScanRadar;