import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "block motion-safe:animate-pulse rounded-default bg-neutral-bg",
        className,
      )}
    />
  );
}
