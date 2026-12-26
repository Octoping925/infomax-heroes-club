import { cn } from "cn";
import { Loader2Icon } from "lucide-react";
import type * as React from "react";

/** 옆에 항상 "로딩 중" 같은 문구가 붙으므로 아이콘 자체는 스크린리더에서 숨긴다. */
function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <Loader2Icon data-slot="spinner" aria-hidden="true" className={cn("size-4 animate-spin", className)} {...props} />
  );
}

export { Spinner };
