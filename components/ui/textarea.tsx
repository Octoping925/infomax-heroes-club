import { cn } from "cn";
import type * as React from "react";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "block w-full px-4 py-3 font-mono text-sm placeholder:text-gray-500 rounded-lg border border-input bg-field text-foreground scheme-dark transition-colors outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive/60",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
