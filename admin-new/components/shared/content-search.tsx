"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

export function ContentSearch({
  value,
  onChange,
  placeholder = "Search...",
  debounceMs = 1000,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  debounceMs?: number;
}) {
  const [searchState, setSearchState] = useState(() => ({
    value,
    draft: value,
  }));

  if (value !== searchState.value) {
    setSearchState({
      value,
      draft: value === searchState.draft ? searchState.draft : value,
    });
  }

  const draft = searchState.draft;

  useEffect(() => {
    const timeout = setTimeout(() => onChange(draft), debounceMs);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  return (
    <div className="relative w-full sm:max-w-xs">
      <Search
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
        aria-hidden="true"
      />
      <Input
        value={draft}
        onChange={(e) =>
          setSearchState((current) => ({ ...current, draft: e.target.value }))
        }
        placeholder={placeholder}
        className="pl-9"
        aria-label={placeholder}
      />
    </div>
  );
}
