import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "cn";

function Badge({ className, render, ...props }: useRender.ComponentProps<"span">) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">({ className: cn("rounded px-2 py-0.5", className) }, props),
    render,
    state: { slot: "badge" },
  });
}

export { Badge };
