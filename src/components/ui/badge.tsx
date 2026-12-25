import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";

export const badgeVariants = cva(
  "inline-flex max-w-full items-center gap-1.5 border px-2 py-0.5 text-[0.875rem] leading-snug font-semibold no-underline [overflow-wrap:anywhere] [&_svg]:size-3.5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "border-primary bg-primary text-primary-foreground",
        outline: "border-input bg-card text-foreground [a&]:hover:border-foreground [a&]:hover:bg-muted",
        muted: "border-transparent bg-muted text-foreground [a&]:hover:bg-border",
        thread: "border-transparent bg-[var(--g)] text-[var(--on)]",
        alert: "border-destructive bg-card text-destructive",
      },
    },
    defaultVariants: { variant: "outline" },
  },
);

export function Badge({ className, variant, ...props }: ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={badgeVariants({ variant, className })} {...props} />;
}
