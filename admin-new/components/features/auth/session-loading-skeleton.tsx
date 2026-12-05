import { Skeleton } from "@/components/ui/skeleton";

export function SessionLoadingSkeleton() {
  return (
    <main
      className="fixed inset-0 z-[100] min-h-screen bg-background p-4 sm:p-8"
      role="status"
      aria-live="polite"
      aria-label="Checking your session"
    >
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl gap-6">
        <Skeleton className="hidden w-64 shrink-0 rounded-2xl lg:block" />
        <div className="flex-1 space-y-6">
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-96 w-full rounded-2xl" />
        </div>
      </div>
    </main>
  );
}
