import { motion, useReducedMotion } from "framer-motion";

interface MetricBarProps {
  value: number;
  maxValue?: number;
  /** Tailwind-ish bg class for the fill (e.g. "bg-primary"). */
  colorClass?: string;
  /** Optional glow color for the fill shadow (e.g. "#39ff88"). */
  glowColor?: string;
  showValue?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeClasses = { sm: "h-1", md: "h-1.5", lg: "h-2" } as const;

/**
 * Animated horizontal metric bar. The width transitions from 0 to the target
 * percentage on mount using framer-motion. Always renders real data.
 */
export const MetricBar = ({
  value,
  maxValue = 100,
  colorClass = "bg-primary",
  glowColor,
  showValue = true,
  size = "md",
  className,
}: MetricBarProps) => {
  const reduced = useReducedMotion();
  const percentage = Math.max(0, Math.min(100, (value / maxValue) * 100));

  return (
    <div className={`flex items-center gap-3 ${className ?? ""}`}>
      <div className={`os3a-bar-track flex-1 ${sizeClasses[size]}`}>
        <motion.div
          className={`os3a-bar-fill h-full rounded-full ${colorClass}`}
          style={glowColor ? { boxShadow: `0 0 10px ${glowColor}66` } : undefined}
          initial={{ width: reduced ? `${percentage}%` : "0%" }}
          animate={{ width: `${percentage}%` }}
          transition={{ duration: reduced ? 0 : 1.1, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
      {showValue && (
        <span className="w-8 text-right font-mono text-sm font-medium text-foreground/80">
          {Math.round(value)}
        </span>
      )}
    </div>
  );
};

export default MetricBar;