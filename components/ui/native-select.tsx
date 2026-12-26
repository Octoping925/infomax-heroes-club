import { cn } from "cn";
import { ChevronDownIcon } from "lucide-react";
import type * as React from "react";

type NativeSelectProps = Omit<React.ComponentProps<"select">, "size"> & {
  readonly size?: "sm" | "default";
};

/** className은 너비와 배치를 정하는 바깥 래퍼에 붙는다. */
function NativeSelect({ className, size = "default", ...props }: NativeSelectProps) {
  return (
    <div data-slot="native-select-wrapper" className={cn("relative w-fit", className)}>
      <select
        data-slot="native-select"
        data-size={size}
        className="min-h-11 w-full min-w-0 appearance-none truncate py-2 pr-8 pl-3 text-sm data-[size=sm]:min-h-10 data-[size=sm]:py-1.5 data-[size=sm]:text-xs rounded-lg border border-input bg-field text-foreground scheme-dark transition-colors outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive/60"
        {...props}
      />
      <ChevronDownIcon
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground"
      />
    </div>
  );
}

function NativeSelectOption({ className, ...props }: React.ComponentProps<"option">) {
  return (
    <option
      data-slot="native-select-option"
      className={cn("bg-popover text-popover-foreground", className)}
      {...props}
    />
  );
}

export { NativeSelect, NativeSelectOption };
