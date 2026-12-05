import { Suspense } from "react";
import { AdminListTableSkeleton } from "@/components/layout/admin-skeletons";
import { Skeleton } from "@/components/ui/skeleton";

function AdminLoadingFallback() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading admin workspace"
      className="admin-theme min-h-screen bg-background text-text lg:flex"
    >
      <aside
        aria-hidden="true"
        className="hidden w-64 shrink-0 border-r border-border bg-surface px-3 py-5 lg:sticky lg:top-0 lg:block lg:h-screen"
      >
        <div className="flex items-center gap-3 px-3">
          <Skeleton className="h-10 w-10 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-2.5 w-24" />
          </div>
        </div>
        <div className="mt-10 space-y-2 px-1">
          <div className="mb-3 flex items-center gap-3 px-2">
            <Skeleton className="h-2.5 w-12" />
            <div className="h-px flex-1 bg-border" />
          </div>
          {Array.from({ length: 8 }).map((_, index) => (
            <div
              key={index}
              className="flex h-10 items-center gap-2.5 px-2"
            >
              <Skeleton className="h-4 w-4 shrink-0" />
              <Skeleton className="h-3.5 flex-1" />
            </div>
          ))}
        </div>
      </aside>

      <div className="flex min-h-screen flex-1 flex-col">
        <header
          aria-hidden="true"
          className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-surface px-4 sm:px-6"
        >
          <Skeleton className="h-9 w-9 lg:hidden" />
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-9" />
            <Skeleton className="h-9 w-9 rounded-full" />
          </div>
        </header>

        <main className="flex-1 bg-background px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-[1280px] flex flex-col gap-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex-1 space-y-2">
                <Skeleton className="h-7 w-40" />
                <Skeleton className="h-4 w-full max-w-xl" />
              </div>
              <div className="flex gap-2">
                <Skeleton className="h-11 w-36" />
                <Skeleton className="h-11 w-32" />
              </div>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 flex-col gap-3 sm:flex-row">
                <Skeleton className="h-11 w-full flex-1 sm:min-w-56" />
                <Skeleton className="h-9 w-full sm:w-36" />
                <Skeleton className="h-9 w-full sm:w-32" />
              </div>
              <Skeleton className="h-3 w-24" />
            </div>
            <AdminListTableSkeleton rows={6} columns={6} pagination />
          </div>
        </main>
      </div>
    </div>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<AdminLoadingFallback />}>{children}</Suspense>
  );
}
