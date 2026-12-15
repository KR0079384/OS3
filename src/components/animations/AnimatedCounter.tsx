import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";

interface AnimatedCounterProps {
  /** The numeric value to display (e.g. a real security score). */
  value: number;
  /** Duration of the count-up in milliseconds. */
  duration?: number;
  /** Optional formatting suffix, e.g. "%". */
  suffix?: string;
  className?: string;
}

/**
 * Counts up to `value` when mounted. Uses real data passed in by the caller;
 * never fabricates a value. Falls back to the final value instantly when the
 * user prefers reduced motion.
 */
export const AnimatedCounter = ({
  value,
  duration = 900,
  suffix = "",
  className,
}: AnimatedCounterProps) => {
  const [display, setDisplay] = useState(value);
  const reduced = useReducedMotion();
  const started = useRef(false);

  useEffect(() => {
    if (reduced) {
      setDisplay(value);
      return;
    }
    // Only animate on first mount for a given value; subsequent changes snap.
    if (started.current) {
      setDisplay(value);
      return;
    }
    started.current = true;

    let raf = 0;
    const start = performance.now();
    const from = 0;

    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(raf);
  }, [value, duration, reduced]);

  return (
    <span className={className}>
      {display}
      {suffix}
    </span>
  );
};

export default AnimatedCounter;