import { clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const merge = extendTailwindMerge({ prefix: "tw" });

/** Join class names; later Tailwind utilities win over earlier ones. */
export function cn(...inputs) {
  return merge(clsx(inputs));
}
