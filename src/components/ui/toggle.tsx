"use client";

import { useOptimistic, useTransition, type ReactNode } from "react";
import { buttonVariants } from "./button";

/** A two-state button that answers at once and lets the server catch up. */
export function Toggle({ action, pressed, on, off, count, icon, size = "sm" }: {
  action: (next: boolean) => Promise<void>;
  pressed: boolean; on: string; off: string; count?: number; icon?: ReactNode; size?: "sm" | "default";
}) {
  const [pending, start] = useTransition();
  const [current, flip] = useOptimistic(pressed);
  const shown = count === undefined ? undefined : count + Number(current) - Number(pressed);
  return (
    <button
      type="button"
      aria-pressed={current}
      className={buttonVariants({ variant: current ? "default" : "outline", size, className: "aria-pressed:[&_svg]:fill-current" })}
      onClick={() => {
        if (pending) return;
        start(async () => {
          flip(!current);
          await action(!current);
        });
      }}
    >
      {icon}
      {/* Both labels hold the space, so the button keeps its width when it changes. */}
      <span className="grid">
        <span className={`col-start-1 row-start-1 ${current || on === off ? "" : "invisible"}`}>{on}</span>
        {on === off ? null : <span className={`col-start-1 row-start-1 ${current ? "invisible" : ""}`}>{off}</span>}
      </span>
      {shown === undefined ? null : <span className="min-w-[1ch] tabular-nums">{shown}</span>}
    </button>
  );
}
