import { cva, type VariantProps } from "class-variance-authority";
import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export const buttonVariants = cva(
  "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-md px-5 text-[0.95rem] font-semibold transition duration-200 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-accent text-on-accent shadow-glow hover:brightness-90 active:scale-[0.98]",
        secondary: "border border-field-line bg-surface text-ink hover:border-accent hover:bg-accent/[0.05]",
        ghost: "text-accent hover:bg-accent/[0.07] hover:text-ink",
      },
      size: { sm: "min-h-9 rounded-md px-3.5 text-sm", md: "", lg: "min-h-12 px-6 text-base" },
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
