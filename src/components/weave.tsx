import type { CSSProperties } from "react";
import type { ContributionType } from "@/config/site";

/** Horizontal runs of same-coloured stitches as one path per colour. */
function paths(rows: number[][]) {
  const out: Record<number, string> = {};
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      let end = x + 1;
      while (end < row.length && row[end] === row[x]) end++;
      if (row[x]) out[row[x]] = `${out[row[x]] ?? ""}M${x} ${y}h${end - x}v1h-${end - x}z`;
      x = end;
    }
  });
  return Object.entries(out);
}

/** A small repeatable number stream from any text (FNV-1a, then xorshift). */
function stream(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return (max: number) => {
    h ^= h << 13; h ^= h >>> 17; h ^= h << 5;
    return (h >>> 0) % max;
  };
}

// Stepped shapes seen in Dhaka cloth, as distance from the middle of the motif.
const shapes = [
  (x: number, y: number) => x + y,
  (x: number, y: number) => Math.max(x, y) + (Math.min(x, y) >> 1),
  (x: number, y: number) => x + (y >> 1),
  (x: number, y: number) => (x >> 1) + y,
  (x: number, y: number) => Math.abs(x - y) + (Math.min(x, y) >> 1),
];

/** One quarter of a motif: 0 is the ground, 1 to 3 are threads. */
function quarter(seed: string) {
  const next = stream(seed);
  next(7);
  const n = 8 + next(4) * 2;
  const main = shapes[next(shapes.length)];
  const corner = shapes[next(3)];
  const band = 1 + next(2);
  const size = Math.round(n * (0.6 + next(5) / 10));
  const threads = [[2, 0, 1, 3, 0], [3, 1, 0, 2, 1, 0], [1, 2, 3, 0], [2, 1, 0, 3], [0, 3, 2, 1, 0]][next(5)];
  const filler = 1 + next(3);
  return Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => {
    const d = main(x, y);
    if (d < size) return threads[Math.floor(d / band) % threads.length];
    const c = corner(n - 1 - x, n - 1 - y);
    if (c < n * 0.45) return c % 3 === 0 ? filler : c % 3 === 1 ? 0 : 2;
    return 0;
  }));
}

/** The cover of a piece of work: its id picks the motif, its type picks the thread. Decorative. */
export function Weave({ seed, type, cell = 6, className = "" }: { seed: string; type: ContributionType; cell?: number; className?: string }) {
  const q = quarter(seed);
  const n = q.length;
  const id = `w${seed.replace(/[^a-z0-9]/gi, "")}${cell}`;
  return (
    <div aria-hidden="true" className={`weave thread-${type} ${className}`} style={{ "--cell": `${cell}px` } as CSSProperties}>
      <svg shapeRendering="crispEdges">
        <defs>
          <g id={`${id}q`}>{paths(q).map(([thread, d]) => <path key={thread} d={d} style={{ fill: `var(--t${thread})` }} />)}</g>
          <pattern id={id} width={n * 2} height={n * 2} patternUnits="userSpaceOnUse" patternTransform={`scale(${cell})`}>
            {["1,1", "-1,1", "1,-1", "-1,-1"].map((s) => <use key={s} href={`#${id}q`} transform={`translate(${n} ${n}) scale(${s})`} />)}
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id})`} />
      </svg>
    </div>
  );
}

const mark = [[0, 0, 0, 1], [0, 0, 1, 2], [0, 1, 2, 3], [1, 2, 3, 4]];
const markFill = ["", "#f5a800", "#d4145a", "#2f3fe0", "#ffffff"];

/** The Bodh mark: one stitched diamond. */
export function Mark({ className = "size-7" }: { className?: string }) {
  const full = [...mark, ...mark.slice(0, 3).reverse()].map((r) => [...r, ...r.slice(0, 3).reverse()]);
  return (
    <svg viewBox="0 0 7 7" shapeRendering="crispEdges" className={className} aria-hidden="true">
      {paths(full).map(([thread, d]) => <path key={thread} d={d} fill={markFill[Number(thread)]} />)}
    </svg>
  );
}
