"use client";

import { lazy, Suspense, useState, type ComponentProps, type ReactNode } from "react";
import type { Button } from "./button";
import { buttonVariants } from "./button";

const load = () => import("./dialog");
const Dialog = lazy(() => load().then((m) => ({ default: m.Dialog })));

/** A button that opens its children in a dialog. The dialog code loads on first use. */
export function Modal({ trigger, title, description, children, variant = "outline", size, className, plain = false, ...props }:
  Omit<ComponentProps<typeof Button>, "title"> & { trigger: ReactNode; title: string; description?: ReactNode; plain?: boolean }) {
  const [open, setOpen] = useState<boolean>();
  return (
    <>
      <button type="button" {...props} aria-haspopup="dialog" onPointerEnter={load} onFocus={load} onClick={() => setOpen(true)}
        className={plain ? className : buttonVariants({ variant, size, className })}>
        {trigger}
      </button>
      {open === undefined ? null : (
        <Suspense fallback={null}><Dialog open={open} onOpenChange={setOpen} title={title} description={description}>{children}</Dialog></Suspense>
      )}
    </>
  );
}
