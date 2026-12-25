"use client";

// Adapted from React Bits "ShapeGrid" (reactbits.dev, MIT + Commons Clause, (c) David Haz).
// Kept: the canvas grid whose cells light under the pointer and fade as a trail. Removed: the
// drifting grid, tilt, glow and idle loop. Nothing is drawn, and no frame runs, until a mouse
// moves over it, and it stops as soon as the last stitch has faded.
import { useEffect, useRef } from "react";

const threads = ["#f5a800", "#ff4f8b", "#5565ff", "#ffffff", "#00a878"];
const life = 700;

export function StitchTrail() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !host || !ctx || !matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    const lit = new Map<string, { x: number; y: number; at: number; fill: string }>();
    let frame = 0, cell = 14, last: [number, number] | null = null;

    const draw = (now: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const [key, s] of lit) {
        const left = 1 - (now - s.at) / life;
        if (left <= 0) { lit.delete(key); continue; }
        ctx.globalAlpha = Math.min(1, left * 1.6);
        ctx.fillStyle = s.fill;
        ctx.fillRect(s.x * cell, s.y * cell, cell - 1, cell - 1);
      }
      frame = lit.size ? requestAnimationFrame(draw) : 0;
    };
    const stitch = (x: number, y: number, at: number) =>
      lit.set(`${x},${y}`, { x, y, at, fill: threads[Math.abs(x * 7 + y * 3) % threads.length] });
    const enter = () => {
      cell = parseFloat(getComputedStyle(host).height) / 38;
      canvas.width = host.clientWidth;
      canvas.height = host.clientHeight;
      last = null;
    };
    const move = (event: PointerEvent) => {
      const box = host.getBoundingClientRect();
      const to: [number, number] = [Math.floor((event.clientX - box.left) / cell), Math.floor((event.clientY - box.top) / cell)];
      const from = last ?? to;
      const steps = Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1]), 1);
      const now = performance.now();
      for (let i = 1; i <= steps; i++) {
        const x = Math.round(from[0] + ((to[0] - from[0]) * i) / steps);
        const y = Math.round(from[1] + ((to[1] - from[1]) * i) / steps);
        for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) stitch(x + dx, y + dy, now - (dx || dy ? life * 0.35 : 0));
      }
      last = to;
      frame ||= requestAnimationFrame(draw);
    };
    host.addEventListener("pointerenter", enter);
    host.addEventListener("pointermove", move, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      host.removeEventListener("pointerenter", enter);
      host.removeEventListener("pointermove", move);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0" />;
}
