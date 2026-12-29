import React from "react";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { cn } from "../../lib/utils";

export const DropdownMenu = Menu.Root;
export const DropdownMenuTrigger = Menu.Trigger;

export function DropdownMenuContent({ className, sideOffset = 8, align = "end", ...props }) {
  return (
    <Menu.Portal>
      <Menu.Content
        sideOffset={sideOffset}
        align={align}
        className={cn(
          "cc-pop tw:z-[1300] tw:min-w-56 tw:rounded-sm tw:border tw:border-solid tw:border-line tw:bg-surface tw:p-1.5 tw:text-ink tw:shadow-float",
          className
        )}
        {...props}
      />
    </Menu.Portal>
  );
}

export function DropdownMenuItem({ className, danger = false, ...props }) {
  return (
    <Menu.Item
      className={cn(
        "tw:flex tw:cursor-pointer tw:select-none tw:items-center tw:gap-2.5 tw:rounded-sm tw:px-2.5 tw:py-2 tw:text-sm tw:font-medium tw:no-underline tw:outline-none tw:data-[highlighted]:bg-sunken",
        danger ? "tw:text-danger" : "tw:text-ink",
        className
      )}
      {...props}
    />
  );
}

export function DropdownMenuSeparator() {
  return <Menu.Separator className="tw:my-1.5 tw:h-px tw:bg-line" />;
}
