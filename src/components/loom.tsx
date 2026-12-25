import type { ReactElement } from "react";
import { StitchTrail } from "@/components/react-bits/stitch-trail";

// The word बोध on a stitch grid, one string per row.
const word = [
  ".............#####.........................",
  ".............######........................",
  ".............#######.......................",
  ".................####......................",
  "..................###......................",
  "..................###......................",
  "..................####.....................",
  "#########################...#####...#######",
  "#########################..#######..#######",
  "#########################.########..#######",
  "..........#####...#####...###..###...####..",
  "...........####....###....###..###...####..",
  "...#######.####....###....####.......####..",
  "..########.####....###.....####.##...####..",
  ".#########.####....###......######...####..",
  ".#######...####....###......######...####..",
  ".###..###..####....###.....#####.....####..",
  ".####..##.#####....###.....####......####..",
  ".#####.########....###.....#####...######..",
  "..#############....###......#############..",
  "...############....###.......############..",
  ".....####..####....###........######.####..",
  "...........####....###...............####..",
  "...........####....###...............####..",
];

const rows = 38;
const cols = 200;
const left = Math.floor((cols - word[0].length) / 2);
const top = 7;

// The weft changes colour as the word is woven: matra, headline, then the letters.
const weft = (y: number) => (y < 6 ? "#ff4f8b" : y < 11 ? "#f5a800" : "#ffffff");

const letters = () => {
  const out: Record<string, string> = {};
  word.forEach((row, y) => {
    for (const run of row.matchAll(/#+/g)) out[weft(y)] = `${out[weft(y)] ?? ""}M${left + run.index} ${top + y}h${run[0].length}v1h-${run[0].length}z`;
  });
  return Object.entries(out);
};

/** Nested stepped diamonds, outermost first. */
function Medallion({ x, y, sizes }: { x: number; y: number; sizes: [number, string][] }) {
  return sizes.map(([r, fill]): ReactElement => (
    <path key={r} fill={fill} d={Array.from({ length: r * 2 - 1 }, (_, i) => {
      const half = r - 1 - Math.abs(r - 1 - i);
      return `M${x - half} ${y - r + 1 + i}h${half * 2 + 1}v1h-${half * 2 + 1}z`;
    }).join("")} />
  ));
}

const big: [number, string][] = [[12, "#2f3fe0"], [10, "#17131f"], [9, "#f5a800"], [7, "#d4145a"], [5, "#ffffff"], [3, "#17131f"], [1, "#f5a800"]];
const small: [number, string][] = [[5, "#00694a"], [3, "#f5a800"], [1, "#17131f"]];

/** The homepage cloth: Bodh, woven. Everything here is markup; only the trail under a pointer is script. */
export function Loom() {
  const middle = left + 21;
  return (
    <div className="loom relative overflow-hidden bg-night" role="img" aria-label="The word Bodh woven in Devanagari on Dhaka cloth">
      <div className="loom-cloth cloth absolute inset-0">
        <svg shapeRendering="crispEdges" viewBox={`0 0 ${cols} ${rows}`} className="absolute top-0 h-full"
          style={{ width: `calc(var(--cell) * ${cols})`, left: `calc(round(down, 50%, var(--cell)) - var(--cell) * ${cols / 2})` }}>
          <defs>
            <pattern id="loom-edge" width="16" height="5" patternUnits="userSpaceOnUse">
              <path fill="#f5a800" d="M0 0h16v5H0z" />
              <path fill="#d4145a" d="M0 0h9v1H0zM1 1h7v1H1zM2 2h5v1H2zM3 3h3v1H3zM4 4h1v1H4z" />
              <path fill="#2f3fe0" d="M12 0h1v1h-1zM11 1h3v1h-3zM10 2h5v1h-5zM9 3h7v1H9zM8 4h8v1H8zM0 4h1v1H0z" />
              <path fill="#fff" d="M3 0h3v1H3zM4 1h1v1H4zM11 4h3v1h-3zM12 3h1v1h-1z" />
            </pattern>
            <pattern id="loom-field" width="8" height="8" patternUnits="userSpaceOnUse">
              <path fill="#2e2640" d="M4 0h1v1H4zM3 1h1v1H3zM5 1h1v1H5zM2 2h1v1H2zM6 2h1v1H6zM1 3h1v1H1zM7 3h1v1H7zM0 4h1v1H0zM1 5h1v1H1zM7 5h1v1H7zM2 6h1v1H2zM6 6h1v1H6zM3 7h1v1H3zM5 7h1v1H5z" />
              <path fill="#47395f" d="M4 4h1v1H4z" />
            </pattern>
          </defs>
          <path fill="url(#loom-field)" d={`M0 5h${cols}v${rows - 10}H0z`} />
          <path fill="url(#loom-edge)" d={`M0 0h${cols}v5H0z`} />
          <g transform={`translate(0 ${rows}) scale(1 -1)`}><path fill="url(#loom-edge)" d={`M0 0h${cols}v5H0z`} /></g>
          {[-1, 1].map((side) => [0, 1, 2].map((n) => (
            <g key={`${side}${n}`}>
              <Medallion x={middle + side * (36 + n * 24)} y={18} sizes={big} />
              <Medallion x={middle + side * (48 + n * 24)} y={18} sizes={small} />
            </g>
          )))}
          {letters().map(([fill, d]) => <path key={fill} fill={fill} d={d} />)}
        </svg>
      </div>
      <span aria-hidden="true" className="loom-shuttle absolute inset-x-0 -top-0.5 h-1 bg-white" />
      <StitchTrail />
    </div>
  );
}
