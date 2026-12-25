// Adapted from React Bits "GradualBlur" (reactbits.dev, MIT + Commons Clause, (c) David Haz).
// Kept: the stacked, masked blur layers with exponential falloff. Removed: the scroll and
// pointer listeners, so it renders on the server and ships no JavaScript.
import type { CSSProperties } from "react";

export function GradualBlur({ height, strength = 0.5, layers = 3, className = "" }: {
  height: string; strength?: number; layers?: number; className?: string;
}) {
  const level = (t: number) => strength * 12 * ((2 ** (4 * t) - 1) / 15);
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-x-0 ${className}`} style={{ height }}>
      {Array.from({ length: layers }, (_, i) => {
        const radius = Math.sqrt(level((i + 1) / layers) ** 2 - level(i / layers) ** 2);
        const mask = `linear-gradient(to bottom, transparent ${((i / layers) * 100).toFixed(1)}%, #000 ${(((i + 1) / layers) * 100).toFixed(1)}%)`;
        const style: CSSProperties = {
          position: "absolute", inset: 0,
          backdropFilter: `blur(${radius.toFixed(2)}px)`, WebkitBackdropFilter: `blur(${radius.toFixed(2)}px)`,
          maskImage: mask, WebkitMaskImage: mask,
        };
        return <div key={i} style={style} />;
      })}
    </div>
  );
}
