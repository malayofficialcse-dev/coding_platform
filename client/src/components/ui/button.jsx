import React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { cn } from "../../lib/utils";

const buttonVariants = cva(
  "cc-press tw:inline-flex tw:items-center tw:justify-center tw:gap-2 tw:whitespace-nowrap tw:rounded-sm tw:border tw:border-solid tw:font-sans tw:font-semibold tw:no-underline tw:transition-colors tw:duration-150 tw:disabled:opacity-55 tw:disabled:cursor-not-allowed",
  {
    variants: {
      variant: {
        primary: "tw:bg-primary tw:border-primary tw:text-on-primary tw:hover:bg-primary-strong tw:hover:border-primary-strong tw:hover:text-on-primary",
        outline: "tw:bg-surface tw:border-line tw:text-ink tw:hover:border-line-strong tw:hover:bg-sunken tw:hover:text-ink",
        ghost: "tw:bg-transparent tw:border-transparent tw:text-dim tw:hover:bg-sunken tw:hover:text-ink",
        soft: "tw:bg-primary-soft tw:border-transparent tw:text-primary tw:hover:border-primary tw:hover:text-primary",
        danger: "tw:bg-transparent tw:border-line tw:text-danger tw:hover:border-danger tw:hover:text-danger",
      },
      size: {
        sm: "tw:h-8 tw:px-3 tw:text-[13px]",
        md: "tw:h-10 tw:px-4 tw:text-sm",
        lg: "tw:h-12 tw:px-6 tw:text-[15px]",
        icon: "tw:h-9 tw:w-9 tw:p-0",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  }
);

export const Button = React.forwardRef(function Button(
  { className, variant, size, asChild = false, type, ...props },
  ref
) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      ref={ref}
      type={asChild ? undefined : type || "button"}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
});
