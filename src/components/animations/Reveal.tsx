import { type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

interface RevealProps {
  children: ReactNode;
  /** Stagger delay in seconds. */
  delay?: number;
  /** Vertical drift distance in px. */
  y?: number;
  className?: string;
  as?: "div" | "section" | "li";
}

/**
 * Scroll-triggered entrance wrapper. Uses framer-motion's whileInView so it
 * animates once when the element enters the viewport and is disabled entirely
 * when the user prefers reduced motion.
 */
export const Reveal = ({
  children,
  delay = 0,
  y = 24,
  className,
  as: _as = "div",
}: RevealProps) => {
  const reduced = useReducedMotion();

  if (reduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
};

export default Reveal;