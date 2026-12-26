"use client";

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const toggleVariants = cva(
  "inline-flex cursor-pointer items-center justify-center gap-1.5 font-semibold whitespace-nowrap transition-colors outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40",
  {
    variants: {
      variant: {
        segment:
          "rounded-lg text-gray-300 hover:text-foreground data-pressed:bg-primary data-pressed:text-primary-foreground",
        subtle:
          "rounded-md text-muted-foreground hover:text-foreground data-pressed:bg-white/15 data-pressed:text-foreground",
        outline:
          "rounded-lg border border-border bg-white/4 text-gray-300 hover:bg-muted data-pressed:border-cyan-400 data-pressed:bg-cyan-500/20 data-pressed:text-cyan-100",
        chip: "shrink-0 rounded-full border border-input text-gray-300 hover:bg-muted hover:text-foreground data-pressed:border-cyan-300/80 data-pressed:bg-accent data-pressed:text-accent-foreground",
        line: "shrink-0 border-b-2 border-transparent text-muted-foreground hover:text-foreground data-pressed:border-cyan-400 data-pressed:text-foreground",
      },
      size: {
        xs: "min-h-8 px-2.5 py-1 text-xs",
        sm: "min-h-9 px-3 py-1 text-xs",
        default: "min-h-10 px-3 py-1.5 text-xs",
        lg: "min-h-11 px-3.5 py-2 text-sm",
      },
    },
    defaultVariants: {
      variant: "segment",
      size: "default",
    },
  },
);

function Toggle({ className, variant, size, ...props }: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
  return <TogglePrimitive data-slot="toggle" className={cn(toggleVariants({ variant, size }), className)} {...props} />;
}

export { Toggle, toggleVariants };
