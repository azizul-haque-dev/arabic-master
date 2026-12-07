import { Skeleton } from "@/components/ui/skeleton";

type AdminListVariant =
  | "arabic-entities"
  | "words"
  | "sentences"
  | "short-sentences"
  | "courses"
  | "sections"
  | "lessons"
  | "conversations";

export function AdminWorkspaceSkeleton({
  children,
}: {
  children: React.ReactNode;
}) {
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
            <div key={index} className="flex h-10 items-center gap-2.5 px-2">
              <Skeleton className="h-4 w-4 shrink-0" />
              <Skeleton className="h-3.5 flex-1" />
            </div>
          ))}
        </div>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <header
          aria-hidden="true"
          className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-surface px-4 sm:px-6"
        >
          <Skeleton className="h-9 w-9 rounded-lg lg:hidden" />
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-9" />
            <Skeleton className="h-9 w-9 rounded-full" />
          </div>
        </header>

        <main className="min-w-0 flex-1 bg-background px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto min-w-0 max-w-[1280px] [overflow-wrap:anywhere]">{children}</div>
        </main>
      </div>
    </div>
  );
}

const ADMIN_LIST_LAYOUTS: Record<
  AdminListVariant,
  {
    label: string;
    rows: number;
    actions: number;
    filters: number;
    columns: number;
    multilineColumns: number[];
    badgeColumns: number[];
    selectable?: boolean;
    pagination?: boolean;
    arabic?: boolean;
    rowActions?: number;
  }
> = {
  "arabic-entities": {
    label: "Arabic entities",
    rows: 6,
    actions: 2,
    filters: 3,
    columns: 6,
    multilineColumns: [0, 1],
    badgeColumns: [4],
    selectable: true,
    pagination: true,
    arabic: true,
    rowActions: 2,
  },
  words: {
    label: "words",
    rows: 6,
    actions: 2,
    filters: 3,
    columns: 6,
    multilineColumns: [0, 1],
    badgeColumns: [2, 4],
    pagination: true,
    arabic: true,
  },
  sentences: {
    label: "sentences",
    rows: 6,
    actions: 2,
    filters: 3,
    columns: 7,
    multilineColumns: [0, 1],
    badgeColumns: [2, 3, 5],
    pagination: true,
    arabic: true,
  },
  "short-sentences": {
    label: "short sentences",
    rows: 6,
    actions: 2,
    filters: 2,
    columns: 7,
    multilineColumns: [0, 1],
    badgeColumns: [2, 3, 5],
    pagination: true,
    arabic: true,
  },
  courses: {
    label: "courses",
    rows: 4,
    actions: 1,
    filters: 1,
    columns: 6,
    multilineColumns: [0],
    badgeColumns: [1, 2, 4],
    pagination: true,
  },
  sections: {
    label: "sections",
    rows: 4,
    actions: 1,
    filters: 2,
    columns: 6,
    multilineColumns: [0],
    badgeColumns: [4],
    pagination: true,
  },
  lessons: {
    label: "lessons",
    rows: 5,
    actions: 1,
    filters: 2,
    columns: 5,
    multilineColumns: [0],
    badgeColumns: [3],
    pagination: true,
  },
  conversations: {
    label: "conversations",
    rows: 5,
    actions: 1,
    filters: 1,
    columns: 6,
    multilineColumns: [0],
    badgeColumns: [4],
  },
};

export function AdminListTableSkeleton({
  rows = 6,
  columns = 6,
  selectable = false,
  pagination = false,
  arabic = false,
  multilineColumns = [0],
  badgeColumns = [],
  rowActions = 1,
}: {
  rows?: number;
  columns?: number;
  selectable?: boolean;
  pagination?: boolean;
  arabic?: boolean;
  multilineColumns?: number[];
  badgeColumns?: number[];
  rowActions?: number;
}) {
  return (
    <>
      <div
        aria-hidden="true"
        className="hidden overflow-x-auto rounded-lg border border-border bg-white md:block"
      >
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-background">
            <tr>
              {selectable ? (
                <th className="w-10 px-4 py-3">
                  <Skeleton className="h-4 w-4 rounded-sm" />
                </th>
              ) : null}
              {Array.from({ length: columns }).map((_, index) => (
                <th key={index} className="px-4 py-3">
                  <Skeleton className={index === 0 ? "h-3 w-20" : "h-3 w-16"} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }).map((_, rowIndex) => (
              <tr
                key={rowIndex}
                className="border-b border-border last:border-0"
              >
                {selectable ? (
                  <td className="px-4 py-3">
                    <Skeleton className="h-4 w-4 rounded-sm" />
                  </td>
                ) : null}
                {Array.from({ length: columns }).map((__, columnIndex) => (
                  <td key={columnIndex} className="px-4 py-3 align-middle">
                    {columnIndex === columns - 1 ? (
                      <div className="flex items-center justify-end gap-1">
                        {Array.from({ length: rowActions }).map((___, actionIndex) => (
                          <Skeleton
                            key={actionIndex}
                            className="h-8 w-8 rounded-lg"
                          />
                        ))}
                      </div>
                    ) : multilineColumns.includes(columnIndex) ? (
                      <div className="flex flex-col gap-1.5">
                        <Skeleton
                          className={`${arabic && columnIndex === 0 ? "h-5" : "h-4"} w-4/5`}
                        />
                        <Skeleton className="h-3 w-1/2" />
                      </div>
                    ) : badgeColumns.includes(columnIndex) ? (
                      <Skeleton className="h-5 w-16 rounded-full" />
                    ) : (
                      <Skeleton className="h-4 w-3/4" />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul
        aria-hidden="true"
        className="flex flex-col gap-3 md:hidden"
      >
        {Array.from({ length: rows }).map((_, index) => (
          <li
            key={index}
            className="flex flex-col gap-3 rounded-lg border border-border bg-white p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <Skeleton className={arabic ? "h-6 w-40 max-w-full" : "h-4 w-40 max-w-full"} />
                <Skeleton className="h-3 w-24" />
              </div>
              <Skeleton className="h-5 w-16 shrink-0 rounded-full" />
            </div>
            <Skeleton className="h-4 w-4/5" />
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-3 w-20" />
            </div>
          </li>
        ))}
      </ul>

      {pagination ? (
        <div
          aria-hidden="true"
          className="flex items-center justify-between border-t border-border pt-4"
        >
          <Skeleton className="h-3 w-36" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-20 rounded-default" />
            <Skeleton className="h-8 w-16 rounded-default" />
          </div>
        </div>
      ) : null}
    </>
  );
}

export function AdminListSkeleton({
  variant,
}: {
  variant: AdminListVariant;
}) {
  const layout = ADMIN_LIST_LAYOUTS[variant];

  return (
    <div
      aria-busy="true"
      aria-label={`Loading ${layout.label}`}
      className="flex flex-col gap-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <Skeleton className="h-7 w-40 max-w-full" />
          <Skeleton className="mt-1 h-4 w-full max-w-xl" />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {Array.from({ length: layout.actions }).map((_, index) => (
            <Skeleton
              key={index}
              className={index === 0 && layout.actions > 1 ? "h-11 w-36" : "h-11 w-32"}
            />
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <Skeleton className="h-11 w-full flex-1 sm:min-w-56" />
          {Array.from({ length: layout.filters }).map((_, index) => (
            <Skeleton
              key={index}
              className={
                index === 0
                  ? "h-9 w-full sm:w-36"
                  : "h-9 w-full sm:w-32"
              }
            />
          ))}
        </div>
        <Skeleton className="h-3 w-24" />
      </div>

      <AdminListTableSkeleton
        rows={layout.rows}
        columns={layout.columns}
        selectable={layout.selectable}
        pagination={layout.pagination}
        arabic={layout.arabic}
        multilineColumns={layout.multilineColumns}
        badgeColumns={layout.badgeColumns}
        rowActions={layout.rowActions}
      />
    </div>
  );
}

export function AdminListWorkspaceSkeleton({
  variant,
}: {
  variant: AdminListVariant;
}) {
  return (
    <AdminWorkspaceSkeleton>
      <AdminListSkeleton variant={variant} />
    </AdminWorkspaceSkeleton>
  );
}

type AdminDetailVariant =
  | "arabic-entity"
  | "word"
  | "sentence"
  | "course"
  | "section"
  | "lesson"
  | "conversation";

function BreadcrumbSkeleton({ segments = 2 }: { segments?: number }) {
  return (
    <nav aria-hidden="true" className="flex items-center gap-1.5">
      {Array.from({ length: segments }).map((_, index) => (
        <div key={index} className="flex items-center gap-1.5">
          {index > 0 ? <Skeleton className="h-3 w-1 rounded-full" /> : null}
          <Skeleton className={index === segments - 1 ? "h-3 w-24" : "h-3 w-20"} />
        </div>
      ))}
    </nav>
  );
}

function DetailHeaderSkeleton({
  variant,
}: {
  variant: AdminDetailVariant;
}) {
  const isArabic = ["arabic-entity", "word", "sentence"].includes(variant);
  const hasDescription = ["course", "section", "lesson"].includes(variant);
  const actionCount =
    variant === "word" || variant === "sentence" || variant === "conversation"
      ? variant === "word"
        ? 3
        : 2
      : variant === "arabic-entity" || variant === "section"
        ? 2
        : 1;

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 flex-col gap-2">
        <Skeleton className={isArabic ? "h-11 w-56 max-w-full" : "h-8 w-64 max-w-full"} />
        {hasDescription ? (
          <Skeleton className="h-4 w-full max-w-xl" />
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-5 w-20 rounded-full" />
          {isArabic ? <Skeleton className="h-5 w-16 rounded-full" /> : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {Array.from({ length: actionCount }).map((_, index) => (
          <Skeleton
            key={index}
            className={index === 0 ? "h-10 w-32" : "h-10 w-24"}
          />
        ))}
      </div>
    </div>
  );
}

function DetailPanelSkeleton({
  kind,
  fieldCount = 4,
}: {
  kind:
    | "fields"
    | "audio"
    | "context"
    | "curriculum"
    | "list"
    | "paragraphs"
    | "review"
    | "status"
    | "metadata"
    | "source"
    | "turns"
    | "usage";
  fieldCount?: number;
}) {
  return (
    <section className="rounded-lg border border-border bg-white p-5">
      {kind === "curriculum" ? (
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-full max-w-xs" />
          </div>
          <Skeleton className="h-8 w-28 shrink-0 rounded-default" />
        </div>
      ) : kind === "context" || kind === "paragraphs" ? (
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-8 w-28 shrink-0 rounded-default" />
        </div>
      ) : (
        <Skeleton className="h-4 w-32" />
      )}
      {kind === "metadata" ? (
        <div className="mt-4 flex flex-col gap-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="flex items-center justify-between gap-4">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-3 w-24" />
            </div>
          ))}
        </div>
      ) : null}
      {kind === "status" ? (
        <>
          <Skeleton className="mt-2 h-3 w-full max-w-sm" />
          <div className="mt-4 flex items-center justify-between border-b border-border pb-3">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
          <Skeleton className="mt-4 h-3 w-24" />
          <div className="mt-1.5 flex items-center gap-2">
            <Skeleton className="h-9 flex-1" />
            <Skeleton className="h-9 w-16 rounded-default" />
          </div>
        </>
      ) : null}
      {kind === "fields" || kind === "audio" || kind === "context" ? (
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {Array.from({
            length: kind === "audio" || kind === "context" ? 2 : fieldCount,
          }).map((_, index) => (
            <div key={index} className="flex flex-col gap-1.5">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-4 w-32 max-w-full" />
            </div>
          ))}
        </div>
      ) : null}
      {kind === "audio" ? (
        <Skeleton className="mt-4 h-24 w-full" />
      ) : null}
      {kind === "paragraphs" ? (
        <>
          <Skeleton className="mt-3 h-4 w-full" />
          <Skeleton className="mt-2 h-4 w-4/5" />
        </>
      ) : null}
      {kind === "context" ? (
        <>
          <div className="border-t border-border pt-3">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-2 h-4 w-4/5" />
            <Skeleton className="mt-1 h-4 w-3/5" />
          </div>
        </>
      ) : null}
      {kind === "list" || kind === "turns" || kind === "curriculum" ? (
        <>
          {kind !== "curriculum" ? (
            <Skeleton className="mt-2 h-3 w-full max-w-sm" />
          ) : null}
          <div className="mt-4 flex flex-col gap-2">
            {Array.from({ length: kind === "turns" ? 3 : 2 }).map((_, index) => (
              <div
                key={index}
                className="flex items-center justify-between gap-3 rounded-default border border-border p-3"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  {kind === "turns" ? (
                    <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
                  ) : null}
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <Skeleton className="h-4 w-40 max-w-full" />
                    <Skeleton className="h-3 w-28 max-w-full" />
                  </div>
                </div>
                <Skeleton className="h-5 w-16 shrink-0 rounded-full" />
              </div>
            ))}
          </div>
        </>
      ) : null}
      {kind === "source" ? (
        <>
          <div className="mt-4 flex flex-col gap-3 rounded-default border border-border bg-neutral-bg/40 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <Skeleton className="h-8 w-40 max-w-full" />
            <Skeleton className="h-3 w-28 max-w-full" />
          </div>
          <Skeleton className="mt-3 h-3 w-full" />
          <Skeleton className="mt-4 h-10 w-full" />
        </>
      ) : null}
      {kind === "usage" ? (
        <div className="mt-4 flex gap-3">
          {Array.from({ length: 2 }).map((_, index) => (
            <div
              key={index}
              className="flex flex-1 flex-col items-center gap-2 rounded-default border border-border px-3 py-3"
            >
              <Skeleton className="h-6 w-6 rounded-full" />
              <Skeleton className="h-6 w-8" />
              <Skeleton className="h-3 w-20" />
            </div>
          ))}
        </div>
      ) : null}
      {kind === "review" ? (
        <>
          <Skeleton className="mt-2 h-3 w-full max-w-sm" />
          <div className="mt-4 flex flex-wrap gap-2">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-9 w-24 rounded-default" />
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}

function LessonTabsSkeleton() {
  return (
    <>
      <div className="flex flex-wrap gap-1 rounded-default bg-neutral-bg p-1">
        {Array.from({ length: 5 }).map((_, index) => (
          <Skeleton
            key={index}
            className={index === 0 ? "h-9 w-24" : "h-9 w-28"}
          />
        ))}
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <section
            key={index}
            className="rounded-lg border border-border bg-white p-5"
          >
            <Skeleton className="h-3 w-20" />
            <Skeleton className="mt-3 h-7 w-16" />
            <Skeleton className="mt-2 h-3 w-24" />
          </section>
        ))}
      </div>
      <div className="mt-6">
        <DetailPanelSkeleton kind="review" />
      </div>
    </>
  );
}

export function AdminDetailSkeleton({
  variant,
}: {
  variant: AdminDetailVariant;
}) {
  const segments = variant === "section" ? 3 : 2;

  return (
    <div
      aria-busy="true"
      aria-label={`Loading ${variant.replace("-", " ")} details`}
      className="flex flex-col gap-6"
    >
      <BreadcrumbSkeleton segments={segments} />
      <DetailHeaderSkeleton variant={variant} />

      {variant === "lesson" ? (
        <LessonTabsSkeleton />
      ) : variant === "course" || variant === "section" ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="flex flex-col gap-6 lg:col-span-2">
            <DetailPanelSkeleton kind="curriculum" />
            <DetailPanelSkeleton kind="review" />
          </div>
          <div className="flex flex-col gap-6">
            <DetailPanelSkeleton kind="metadata" />
          </div>
        </div>
      ) : variant === "conversation" ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="flex flex-col gap-6 lg:col-span-2">
            <DetailPanelSkeleton kind="turns" />
            <DetailPanelSkeleton kind="review" />
          </div>
          <div className="flex flex-col gap-6">
            <DetailPanelSkeleton kind="metadata" />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="flex flex-col gap-6 lg:col-span-2">
            <DetailPanelSkeleton
              kind="fields"
              fieldCount={variant === "arabic-entity" ? 2 : variant === "word" ? 6 : 4}
            />
            {variant === "arabic-entity" ? (
              <>
                <DetailPanelSkeleton kind="audio" />
                <DetailPanelSkeleton kind="review" />
              </>
            ) : variant === "word" ? (
              <>
                <DetailPanelSkeleton kind="paragraphs" />
                <DetailPanelSkeleton kind="source" />
                <DetailPanelSkeleton kind="list" />
              </>
            ) : (
              <>
                <DetailPanelSkeleton kind="context" />
                <DetailPanelSkeleton kind="source" />
              </>
            )}
          </div>
          <div className="flex flex-col gap-6">
            {variant === "arabic-entity" ? (
              <DetailPanelSkeleton kind="list" />
            ) : (
              <>
                <DetailPanelSkeleton kind="status" />
                {variant === "sentence" ? (
                  <>
                    <DetailPanelSkeleton kind="list" />
                    <DetailPanelSkeleton kind="usage" />
                  </>
                ) : null}
              </>
            )}
            <DetailPanelSkeleton kind="metadata" />
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminDetailWorkspaceSkeleton({
  variant,
}: {
  variant: AdminDetailVariant;
}) {
  return (
    <AdminWorkspaceSkeleton>
      <AdminDetailSkeleton variant={variant} />
    </AdminWorkspaceSkeleton>
  );
}
