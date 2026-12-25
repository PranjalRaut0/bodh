"use client";

import { useOptimistic, useTransition } from "react";

/** A two-state button that answers at once and lets the server catch up. */
export function Toggle({ action, pressed, on, off, count, className = "btn btn-quiet btn-small" }: {
  action: (next: boolean) => Promise<void>;
  pressed: boolean; on: string; off: string; count?: number; className?: string;
}) {
  const [pending, start] = useTransition();
  const [current, flip] = useOptimistic(pressed);
  const shown = count === undefined ? undefined : count + Number(current) - Number(pressed);
  return (
    <button
      type="button"
      aria-pressed={current}
      className={`${className} aria-pressed:border-navy aria-pressed:bg-navy aria-pressed:text-paper`}
      onClick={() => {
        if (pending) return;
        start(async () => {
          flip(!current);
          await action(!current);
        });
      }}
    >
      {current ? on : off}
      {shown ? <span className="tabular-nums">{shown}</span> : null}
    </button>
  );
}
