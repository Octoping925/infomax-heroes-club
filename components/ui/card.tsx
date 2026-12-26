import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "cn";

/** 데이터 화면의 기본 패널. section이나 article로 그리려면 render로 태그를 넘긴다. */
function Card({ className, render, ...props }: useRender.ComponentProps<"div">) {
  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">({ className: cn("rounded-[14px] border border-border bg-card", className) }, props),
    render,
    state: { slot: "card" },
  });
}

export { Card };
