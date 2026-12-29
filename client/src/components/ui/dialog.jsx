import React from "react";
import * as Primitive from "@radix-ui/react-dialog";
import { cn } from "../../lib/utils";

export const Dialog = Primitive.Root;
export const DialogClose = Primitive.Close;
export const DialogTitle = Primitive.Title;
export const DialogDescription = Primitive.Description;

export function DialogContent({ className, side = "center", children, ...props }) {
  return (
    <Primitive.Portal>
      <Primitive.Overlay className="cc-fade tw:fixed tw:inset-0 tw:z-[1400] tw:bg-[rgb(8_17_28/0.55)] tw:backdrop-blur-sm" />
      <Primitive.Content
        className={cn(
          "tw:fixed tw:z-[1401] tw:border tw:border-solid tw:border-line tw:bg-surface tw:text-ink tw:shadow-float tw:outline-none",
          side === "right" && "cc-slide-in tw:inset-y-0 tw:right-0 tw:w-[min(340px,88vw)] tw:overflow-y-auto",
          side === "top" && "cc-pop tw:inset-x-4 tw:top-[10vh] tw:mx-auto tw:max-w-[600px] tw:overflow-hidden tw:rounded-sm",
          side === "center" && "cc-pop tw:inset-x-4 tw:top-[12vh] tw:mx-auto tw:max-w-[560px] tw:rounded-sm",
          className
        )}
        {...props}
      >
        {children}
      </Primitive.Content>
    </Primitive.Portal>
  );
}
