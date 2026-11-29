/* eslint-disable @next/next/no-img-element */
import { cn } from "./ui";

export function Logo({ url, className }: { url: string | null; className?: string }) {
  return <img src={url ?? "/icon.svg"} alt="" className={cn("shrink-0 rounded-lg object-contain", className)} />;
}
