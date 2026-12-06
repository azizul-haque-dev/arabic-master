import { Loader2 } from "lucide-react";

export function SessionRefreshLoading() {
  return (
    <main
      className="flex min-h-screen items-center justify-center bg-background px-6"
      role="status"
      aria-live="polite"
      aria-label="Loading..."
    >
      <div className="flex items-center gap-3 text-text-secondary">
        <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />
        <span className="text-sm font-medium">Loading...</span>
      </div>
    </main>
  );
}
