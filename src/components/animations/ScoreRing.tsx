import { motion, useReducedMotion } from "framer-motion";

interface ScoreRingProps {
  value: number;
  size?: number;
  strokeWidth?: number;
  /** Color for the progress arc (e.g. "#39FF88"). */
  color: string;
  label?: string;
  showValue?: boolean;
}

/**
 * Animated circular progress ring driven by a real `value`. Renders the numeric
 * value in the center; animates the stroke from empty to the target on mount.
 */
export const ScoreRing = ({
  value,
  size = 220,
  strokeWidth = 12,
  color,
  label = "SECURITY SCORE",
  showValue = true,
}: ScoreRingProps) => {
  const reduced = useReducedMotion();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, value));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="hsl(var(--muted) / 0.4)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: reduced ? offset : circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: reduced ? 0 : 1.6, ease: [0.22, 1, 0.36, 1] }}
          style={{
            filter: `drop-shadow(0 0 8px ${color}66)`,
          }}
        />
      </svg>

      {showValue && (
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-5xl md:text-6xl font-black font-mono" style={{ color }}>
            {Math.round(clamped)}
          </span>
          <span className="mt-1 text-[10px] tracking-widest text-foreground/50">{label}</span>
        </div>
      )}
    </div>
  );
};

export default ScoreRing;