import { twMerge } from "tailwind-merge";
export function cn(...classes: Parameters<typeof twMerge>) {
  return twMerge(...classes);
}
