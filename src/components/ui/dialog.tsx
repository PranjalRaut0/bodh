"use client";

import type { ComponentProps, ReactNode } from "react";
import { AlertDialog as AlertPrimitive } from "@base-ui/react/alert-dialog";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";
import { Button, buttonVariants } from "./button";

const overlay = "overlay fixed inset-0 z-50 bg-night/65";
const content = "dialog on-card fixed top-1/2 left-1/2 z-50 grid max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-foreground bg-popover text-popover-foreground outline-none";

type Root = { open: boolean; onOpenChange: (open: boolean) => void };

/** shadcn's dialog with a woven top edge. */
export function Dialog({ open, onOpenChange, title, description, children }: Root & { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className={overlay} />
        <DialogPrimitive.Popup className={content}>
          <span aria-hidden="true" className="selvedge" />
          <div className="grid gap-5 p-5 sm:p-7">
            <div className="pr-10">
              <DialogPrimitive.Title className="heading text-2xl [overflow-wrap:anywhere]">{title}</DialogPrimitive.Title>
              {description ? <DialogPrimitive.Description className="hint mt-1.5">{description}</DialogPrimitive.Description> : null}
            </div>
            {children}
          </div>
          <DialogPrimitive.Close className={buttonVariants({ variant: "ghost", size: "icon", className: "absolute! top-5 right-3 sm:top-7 sm:right-5" })}>
            <XIcon /><span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** shadcn's alert dialog: asks before something that cannot be undone. */
export function ConfirmDialog({ open, onOpenChange, title, action, onConfirm }: Root & { title: string; action: string; onConfirm: () => void } & Pick<ComponentProps<"div">, "id">) {
  return (
    <AlertPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AlertPrimitive.Portal>
        <AlertPrimitive.Backdrop forceRender className={overlay} />
        <AlertPrimitive.Popup className={`${content} max-w-sm!`}>
          <span aria-hidden="true" className="selvedge" />
          <div className="grid gap-6 p-5 sm:p-7">
            <AlertPrimitive.Title className="text-lg font-semibold [overflow-wrap:anywhere]">{title}</AlertPrimitive.Title>
            <div className="flex flex-wrap justify-end gap-3">
              <AlertPrimitive.Close className={buttonVariants({ variant: "outline" })}>Cancel</AlertPrimitive.Close>
              <Button variant="destructive" onClick={onConfirm}>{action}</Button>
            </div>
          </div>
        </AlertPrimitive.Popup>
      </AlertPrimitive.Portal>
    </AlertPrimitive.Root>
  );
}
