"use client";

import { startTransition, useActionState, useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { LatticeLoader } from "@/components/react-bits/lattice-loader";
import type { ActionState } from "@/lib/forms";

type Action = (state: ActionState, data: FormData) => Promise<ActionState>;

/**
 * A form bound to a server action. Works before JavaScript loads; afterwards it keeps what
 * was typed when the action fails and clears the form when it succeeds (if `reset` is set).
 */
export function ActionForm({ action, children, reset = false, confirm, ...props }:
  Omit<ComponentProps<"form">, "action"> & { action: Action; children: ReactNode; reset?: boolean; confirm?: string }) {
  const [state, run, pending] = useActionState(action, null);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok && reset) form.current?.reset();
  }, [state, reset]);

  return (
    <form
      {...props}
      ref={form}
      action={run}
      aria-busy={pending}
      onSubmit={(event) => {
        event.preventDefault();
        if (pending || (confirm && !window.confirm(confirm))) return;
        const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
        startTransition(() => run(data));
      }}
    >
      {children}
      {pending ? <LatticeLoader className="hint inline-flex" /> : null}
      <p role="status" className={state?.error ? "error" : "hint"} hidden={!state?.error && !state?.message}>
        {state?.error ?? state?.message}
      </p>
    </form>
  );
}
