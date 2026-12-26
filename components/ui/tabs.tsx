"use client";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

function Tabs({ className, ...props }: TabsPrimitive.Root.Props) {
  return <TabsPrimitive.Root data-slot="tabs" className={className} {...props} />;
}

const tabsListVariants = cva("group/tabs-list", {
  variants: {
    variant: {
      /** 한 줄 트랙 안에서 선택한 칸을 청록으로 채운다. */
      segment:
        "grid w-full auto-cols-fr grid-flow-col rounded-xl border border-border bg-card p-1 sm:inline-flex sm:w-auto",
      /** 선택한 탭 아래에 청록 밑줄을 긋는다. */
      line: "flex gap-6 overflow-x-auto border-b border-border",
      /** 경기 목록처럼 두 줄짜리 내용을 담는 상자형 탭 */
      tile: "scrollbar-hide flex gap-1.5 overflow-x-auto",
    },
  },
  defaultVariants: { variant: "segment" },
});

function TabsList({
  className,
  variant = "segment",
  ...props
}: TabsPrimitive.List.Props & VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    />
  );
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        "cursor-pointer transition-colors outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-disabled:cursor-not-allowed data-disabled:opacity-50",
        "group-data-[variant=segment]/tabs-list:min-h-10 group-data-[variant=segment]/tabs-list:rounded-lg group-data-[variant=segment]/tabs-list:px-2.5 group-data-[variant=segment]/tabs-list:text-xs group-data-[variant=segment]/tabs-list:font-semibold group-data-[variant=segment]/tabs-list:text-gray-300 group-data-[variant=segment]/tabs-list:hover:text-foreground group-data-[variant=segment]/tabs-list:data-active:bg-primary group-data-[variant=segment]/tabs-list:data-active:text-primary-foreground sm:group-data-[variant=segment]/tabs-list:px-4 sm:group-data-[variant=segment]/tabs-list:text-sm",
        "group-data-[variant=line]/tabs-list:min-h-11 group-data-[variant=line]/tabs-list:shrink-0 group-data-[variant=line]/tabs-list:border-b-2 group-data-[variant=line]/tabs-list:border-transparent group-data-[variant=line]/tabs-list:py-3 group-data-[variant=line]/tabs-list:text-sm group-data-[variant=line]/tabs-list:whitespace-nowrap group-data-[variant=line]/tabs-list:text-muted-foreground group-data-[variant=line]/tabs-list:hover:text-foreground group-data-[variant=line]/tabs-list:data-active:border-cyan-400 group-data-[variant=line]/tabs-list:data-active:font-semibold group-data-[variant=line]/tabs-list:data-active:text-foreground",
        "group-data-[variant=tile]/tabs-list:shrink-0 group-data-[variant=tile]/tabs-list:rounded-lg group-data-[variant=tile]/tabs-list:border group-data-[variant=tile]/tabs-list:border-t-[3px] group-data-[variant=tile]/tabs-list:border-border group-data-[variant=tile]/tabs-list:bg-white/3 group-data-[variant=tile]/tabs-list:px-3 group-data-[variant=tile]/tabs-list:py-2 group-data-[variant=tile]/tabs-list:text-left group-data-[variant=tile]/tabs-list:text-muted-foreground group-data-[variant=tile]/tabs-list:hover:bg-white/5 group-data-[variant=tile]/tabs-list:data-active:border-white/25 group-data-[variant=tile]/tabs-list:data-active:bg-white/10 group-data-[variant=tile]/tabs-list:data-active:text-foreground",
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return <TabsPrimitive.Panel data-slot="tabs-content" className={cn("outline-none", className)} {...props} />;
}

export { Tabs, TabsContent, TabsList, TabsTrigger };
