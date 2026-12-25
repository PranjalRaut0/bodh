// Adapted from React Bits "LatticeLoader" (reactbits.dev, MIT + Commons Clause, (c) David Haz).
// Kept: the 3x3 orbit pattern and its CSS keyframes. Removed: the timer, status marks and
// hooks, so it renders on the server and ships no JavaScript.
import type { CSSProperties } from "react";

const orbit = [0, 1, 2, 7, null, 3, 6, 5, 4];
const step = 108;
const cycle = Math.round(8 * step);

const css = `
@keyframes lattice-on { 0%, 100% { opacity: .15; transform: scale(.78); } 18%, 42% { opacity: 1; transform: scale(1); } 62% { opacity: .15; transform: scale(.78); } }
@media (prefers-reduced-motion: reduce) { .lattice > span { animation: none !important; opacity: .7 !important; } }
`;

export function LatticeLoader({ label = "Saving", className = "" }: { label?: string; className?: string }) {
  return (
    <span role="status" className={`items-center gap-2 leading-none ${className}`}>
      <style href="lattice-loader" precedence="default">{css}</style>
      <span className="lattice grid shrink-0 grid-cols-[repeat(3,5px)] gap-[2px]" aria-hidden="true">
        {orbit.map((unit, i) => (
          <span
            key={i}
            className="size-[5px] rounded-full bg-current opacity-15"
            style={unit === null ? { opacity: 0.07 } : ({
              animation: `lattice-on ${cycle}ms cubic-bezier(.4,0,.3,1) ${unit * step - cycle * 2}ms infinite`,
            } as CSSProperties)}
          />
        ))}
      </span>
      <span>{label}</span>
    </span>
  );
}
