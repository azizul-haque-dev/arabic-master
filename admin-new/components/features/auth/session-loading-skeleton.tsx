export function SessionLoadingSkeleton() {
  return (
    <main
      className="fixed inset-0 z-[100] min-h-screen bg-background p-4 sm:p-8"
      role="status"
      aria-live="polite"
      aria-label="Checking your session"
    >
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl gap-6">
        <div className="hidden w-64 shrink-0 animate-pulse rounded-2xl bg-neutral-bg lg:block" />
        <div className="flex-1 space-y-6">
          <div className="h-12 w-full animate-pulse rounded-xl bg-neutral-bg" />
          <div className="h-96 w-full animate-pulse rounded-2xl bg-white" />
        </div>
      </div>
    </main>
  );
}
