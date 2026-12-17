import { useId } from "react";

const W = 96;
const H = 32;
const PAD = 3;

/**
 * A week at a glance: a thin gilt line over seven values, no axes and no chart
 * library. It draws itself in once (not with reduced motion). Screen readers get
 * the numbers as words in `label`.
 */
export default function Sparkline({
  values,
  label,
  className = "",
}: {
  values: number[];
  label: string;
  className?: string;
}) {
  const gradient = useId();
  const max = Math.max(...values, 1);
  const step = values.length > 1 ? (W - PAD * 2) / (values.length - 1) : 0;
  const points = values.map((v, i) => [PAD + i * step, H - PAD - (v / max) * (H - PAD * 2)] as const);
  const line = points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const area = `${line} L${points[points.length - 1][0].toFixed(1)} ${H} L${points[0][0].toFixed(1)} ${H} Z`;
  const [lastX, lastY] = points[points.length - 1];

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${W} ${H}`}
      width={W}
      height={H}
      className={`shrink-0 overflow-visible ${className}`}
    >
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--color-gilt)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="var(--color-gilt)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradient})`} />
      <path
        d={line}
        pathLength={1}
        fill="none"
        stroke="var(--color-gilt)"
        strokeWidth={1.25}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="spark-draw"
      />
      {/* today */}
      <circle cx={lastX} cy={lastY} r={2.25} fill="var(--color-gilt)" />
    </svg>
  );
}
