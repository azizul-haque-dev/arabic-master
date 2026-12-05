import { Skeleton } from "@/components/ui/skeleton";

export function SessionLoadingSkeleton() {
  return (
    <main
      className="relative flex min-h-screen w-full flex-col items-center justify-center bg-background px-gutter-mobile py-space-2xl"
      role="status"
      aria-live="polite"
      aria-label="Checking your session"
    >
      <div className="absolute left-4 top-4 sm:left-6 sm:top-6">
        <Skeleton className="h-9 w-28 rounded-lg" />
      </div>
      <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
        <Skeleton className="h-10 w-10 rounded-lg" />
      </div>

      <div className="relative z-10 w-full max-w-md">
        <div className="mb-space-xl flex items-center justify-center gap-2.5">
          <Skeleton className="h-11 w-11 rounded-lg" />
          <div className="space-y-1">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-white p-6 sm:p-8">
          <div className="mb-space-lg flex flex-col items-center gap-2">
            <Skeleton className="h-7 w-36" />
            <Skeleton className="h-4 w-56 max-w-full" />
          </div>

          <Skeleton className="h-11 w-full rounded-lg" />

          <div className="my-space-lg flex items-center gap-space-sm">
            <span className="h-px flex-1 bg-border" />
            <Skeleton className="h-4 w-36" />
            <span className="h-px flex-1 bg-border" />
          </div>

          <div className="space-y-space-md">
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-12" />
              <Skeleton className="h-10 w-full rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-4 w-28" />
              </div>
              <Skeleton className="h-10 w-full rounded-lg" />
            </div>
            <Skeleton className="h-11 w-full rounded-lg" />
          </div>

          <div className="mt-space-lg flex justify-center">
            <Skeleton className="h-4 w-52 max-w-full" />
          </div>
        </div>
      </div>

      <div className="relative z-10 mt-space-xl">
        <Skeleton className="h-4 w-64 max-w-full" />
      </div>
    </main>
  );
}
