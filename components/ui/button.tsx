import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground hover:bg-cyan-400",
        outline: "border-input bg-secondary text-secondary-foreground hover:bg-muted hover:text-foreground",
        ghost: "border-transparent text-gray-300 hover:bg-muted hover:text-foreground",
        accent: "border-cyan-300/40 bg-accent text-accent-foreground hover:bg-cyan-300/25",
        destructive: "border-red-500/40 bg-red-500/10 text-destructive hover:bg-red-500/20",
        link: "border-transparent text-cyan-200 underline-offset-4 hover:underline",
        /** 표나 카드 안의 선수 이름처럼 주변 글자 모양을 그대로 따르는 버튼 */
        text: "border-transparent hover:text-cyan-300",
      },
      size: {
        xs: "min-h-8 gap-1 rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap",
        sm: "min-h-9 gap-1.5 px-3 py-1.5 text-xs font-semibold whitespace-nowrap",
        default: "min-h-10 gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap",
        lg: "min-h-11 gap-2 px-4 py-2 text-sm font-semibold whitespace-nowrap",
        xl: "min-h-14 w-full gap-2 rounded-xl px-6 py-4 text-base font-bold whitespace-nowrap",
        /** 줄바꿈되는 내용을 담는 카드형 버튼 */
        tile: "block shrink px-4 py-3 text-left",
        /** 문장이나 표 안에 놓이는 글자 버튼 */
        inline: "inline-block min-w-0 shrink rounded-sm border-0 text-left",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({ className, variant, size, ...props }: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return <ButtonPrimitive data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export { Button, buttonVariants };
