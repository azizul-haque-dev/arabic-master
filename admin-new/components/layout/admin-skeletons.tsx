import { Skeleton } from "@/components/ui/skeleton";

export function AdminListSkeleton({
  actionWidth = "w-36",
  searchWidth = "max-w-sm",
  rows = 6,
}: {
  actionWidth?: string;
  searchWidth?: string;
  rows?: number;
}) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading admin list"
      className="flex flex-col gap-6"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <Skeleton className="h-7 w-48 max-w-full" />
          <Skeleton className="mt-2 h-4 w-96 max-w-full" />
        </div>
        <Skeleton className={`h-11 shrink-0 ${actionWidth}`} />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Skeleton className={`h-11 w-full flex-1 ${searchWidth}`} />
        <Skeleton className="h-11 w-full sm:w-32" />
      </div>

      <div
        aria-hidden="true"
        className="hidden flex-col gap-3 md:flex"
      >
        {Array.from({ length: rows }).map((_, index) => (
          <Skeleton key={index} className="h-16 w-full" />
        ))}
      </div>

      <div
        aria-hidden="true"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:hidden"
      >
        {Array.from({ length: rows }).map((_, index) => (
          <Skeleton key={index} className="h-36 w-full" />
        ))}
      </div>
    </div>
  );
}

export function AdminDetailSkeleton({
  withAside = true,
  panels = 3,
}: {
  withAside?: boolean;
  panels?: number;
}) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading admin detail"
      className="flex flex-col gap-6"
    >
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-10 w-72 max-w-full" />

      {withAside ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="flex flex-col gap-6 lg:col-span-2">
            {Array.from({ length: panels }).map((_, index) => (
              <Skeleton
                key={index}
                className={index === 0 ? "h-32 w-full" : "h-24 w-full"}
              />
            ))}
          </div>
          <div className="flex flex-col gap-6">
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-36 w-full" />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          {Array.from({ length: panels }).map((_, index) => (
            <Skeleton
              key={index}
              className={index === 0 ? "h-40 w-full" : "h-24 w-full"}
            />
          ))}
        </div>
      )}
    </div>
  );
}
