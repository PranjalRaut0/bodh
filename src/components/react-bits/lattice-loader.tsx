// Adapted from React Bits "LatticeLoader" (reactbits.dev, MIT + Commons Clause, (c) David Haz).
// Kept: the 3x3 orbit pattern and its CSS keyframes, with square stitches for dots. Removed:
// the timer, status marks and hooks, so it renders on the server and ships no JavaScript.
import type { CSSProperties } from "react";

const orbit = [0, 1, 2, 7, null, 3, 6, 5, 4];
const threads = ["bg-rani", "bg-marigold", "bg-leaf", "bg-cobalt"];
const step = 90;
const cycle = Math.round(8 * step);

const css = `@keyframes lattice-on { 0%, 62%, 100% { opacity: .18; } 18%, 42% { opacity: 1; } }`;

export function LatticeLoader({ label = "Saving", className = "" }: { label?: string; className?: string }) {
  return (
    <span role="status" className={`items-center gap-2.5 leading-none ${className}`}>
      <style href="lattice-loader" precedence="default">{css}</style>
      <span className="grid shrink-0 grid-cols-[repeat(3,6px)]" aria-hidden="true">
        {orbit.map((unit, i) => (
          <span key={i} className={`size-1.5 ${unit === null ? "bg-foreground" : `opacity-60 ${threads[unit % 4]}`}`}
            style={unit === null ? undefined : ({ animation: `lattice-on ${cycle}ms linear ${unit * step - cycle * 2}ms infinite` } as CSSProperties)} />
        ))}
      </span>
      <span>{label}</span>
    </span>
  );
}
