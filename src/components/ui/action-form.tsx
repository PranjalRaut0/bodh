"use client";

import { lazy, startTransition, Suspense, useActionState, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { LatticeLoader } from "@/components/react-bits/lattice-loader";
import type { ActionState } from "@/lib/forms";

const ConfirmDialog = lazy(() => import("./dialog").then((m) => ({ default: m.ConfirmDialog })));

type Action = (state: ActionState, data: FormData) => Promise<ActionState>;

/**
 * A form bound to a server action. Works before JavaScript loads; afterwards it keeps what
 * was typed when the action fails and clears the form when it succeeds (if `reset` is set).
 */
export function ActionForm({ action, children, reset = false, confirm, confirmLabel = "Delete", ...props }:
  Omit<ComponentProps<"form">, "action"> & { action: Action; children: ReactNode; reset?: boolean; confirm?: string; confirmLabel?: string }) {
  const [state, run, pending] = useActionState(action, null);
  const [asking, setAsking] = useState<boolean>();
  const form = useRef<HTMLFormElement>(null);
  const held = useRef<FormData>(null);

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
        if (pending) return;
        const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
        if (confirm) {
          held.current = data;
          setAsking(true);
        } else startTransition(() => run(data));
      }}
    >
      {children}
      {pending ? <LatticeLoader className="hint inline-flex" /> : null}
      <p role="status" className={state?.error ? "error" : "hint"} hidden={!state?.error && !state?.message}>
        {state?.error ?? state?.message}
      </p>
      {confirm && asking !== undefined ? (
        <Suspense fallback={null}>
          <ConfirmDialog open={asking} onOpenChange={setAsking} title={confirm} action={confirmLabel} onConfirm={() => {
            const data = held.current;
            setAsking(false);
            if (data) startTransition(() => run(data));
          }} />
        </Suspense>
      ) : null}
    </form>
  );
}
