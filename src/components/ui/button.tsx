import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";

/** shadcn's button on a native element, so it works on the server and costs no script. */
export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 border text-center leading-tight font-[650] no-underline select-none transition-[background-color,color,border-color] duration-150 disabled:opacity-50 aria-busy:opacity-70 [&_svg]:pointer-events-none [&_svg]:size-[1.125em] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "border-primary bg-primary text-primary-foreground hover:border-rani hover:bg-rani active:bg-primary",
        outline: "border-input bg-card text-foreground hover:border-foreground hover:bg-muted active:bg-border",
        ghost: "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground active:bg-border",
        destructive: "border-destructive bg-card text-destructive hover:bg-destructive hover:text-white",
        night: "border-night-line bg-transparent text-white hover:border-white hover:bg-night-lift",
        marigold: "border-marigold bg-marigold text-night hover:border-white hover:bg-white",
      },
      size: { default: "min-h-11 px-5 py-2", sm: "min-h-9 px-3.5 py-1 text-[0.9375rem]", lg: "min-h-13 px-7 py-3 text-[1.0625rem]", icon: "size-11" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export function Button({ className, variant, size, ...props }: ComponentProps<"button"> & VariantProps<typeof buttonVariants>) {
  return <button data-slot="button" className={buttonVariants({ variant, size, className })} {...props} />;
}
