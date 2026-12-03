import { cva, type VariantProps } from "class-variance-authority";
import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export const buttonVariants = cva(
  "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 text-[0.95rem] font-semibold transition duration-200 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-accent text-[#04110F] shadow-glow hover:brightness-110 active:scale-[0.98]",
        secondary: "border border-line bg-white/[0.04] text-ink backdrop-blur hover:border-accent/50 hover:bg-white/[0.07]",
        ghost: "text-ink-muted hover:bg-white/[0.05] hover:text-ink",
      },
      size: { sm: "min-h-9 rounded-lg px-3.5 text-sm", md: "", lg: "min-h-12 px-6 text-base" },
    },
    defaultVariants: { variant: "secondary", size: "md" },
  },
);

type V = VariantProps<typeof buttonVariants>;
export function Button({ className, variant, size, ...p }: ComponentProps<"button"> & V) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...p} />;
}
export function ButtonLink({ className, variant, size, ...p }: ComponentProps<typeof Link> & V) {
  return <Link className={cn(buttonVariants({ variant, size }), className)} {...p} />;
}
