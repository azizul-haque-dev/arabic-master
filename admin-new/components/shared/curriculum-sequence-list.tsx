"use client";

import Link from "next/link";
import { ChevronDown, ChevronUp } from "lucide-react";
import { ContentStatusBadge } from "@/components/shared/content-status-badge";
import { Button } from "@/components/ui/button";
import type { ContentStatus } from "@/lib/types/content";

export type CurriculumSequenceItem = {
  id: string;
  title: string;
  code: string;
  order: number;
  summary: string;
  status: ContentStatus;
  href: string;
};

export function CurriculumSequenceList({
  items,
  itemType,
  isReordering,
  onMove,
}: {
  items: CurriculumSequenceItem[];
  itemType: "section" | "lesson";
  isReordering: boolean;
  onMove: (index: number, direction: -1 | 1) => void;
}) {
  return (
    <ol
      aria-label={`${itemType === "section" ? "Course" : "Section"} ${itemType} sequence`}
      className="relative before:absolute before:bottom-5 before:left-[1.375rem] before:top-5 before:w-0.5 before:bg-[var(--color-primary)]/40"
    >
      {items.map((item, index) => (
        <li
          key={item.id}
          className="relative grid min-w-0 grid-cols-[2.5rem_minmax(0,1fr)] gap-x-3 py-4 first:pt-0 last:pb-0 sm:grid-cols-[2.75rem_minmax(0,1fr)] sm:gap-x-4"
        >
          <span
            aria-hidden="true"
            className="col-span-1 col-start-1 row-span-2 inline-flex h-11 w-11 items-center justify-center self-start rounded-full border-2 border-[var(--color-primary-dark)] bg-[var(--color-primary-dark)] font-[var(--font-heading)] text-base font-bold tabular-nums text-white ring-4 ring-[var(--color-background)]"
          >
            {String(item.order).padStart(2, "0")}
          </span>

          <div className="col-span-1 col-start-2 min-w-0 border-b border-[var(--color-border)] pb-4">
            <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <Link
                  href={item.href}
                  className="break-words font-[var(--font-heading)] text-lg font-semibold leading-6 text-[var(--color-text)] hover:text-[var(--color-primary-dark)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2"
                >
                  {item.title}
                </Link>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--color-text-muted)]">
                  <span>{item.code}</span>
                  <span
                    className="hidden h-4 w-px bg-[var(--color-border-strong)] sm:inline-block"
                    aria-hidden="true"
                  />
                  <span>{item.summary}</span>
                </div>
              </div>
              <ContentStatusBadge status={item.status} className="self-start" />
            </div>

            <div className="mt-3 flex min-w-0 justify-end border-t border-[var(--color-border)] pt-2">
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-11 w-11"
                  disabled={index === 0 || isReordering}
                  aria-label={`Move ${itemType} ${item.title} up`}
                  onClick={() => onMove(index, -1)}
                >
                  <ChevronUp className="h-4 w-4 text-[var(--color-text-muted)]" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-11 w-11"
                  disabled={index === items.length - 1 || isReordering}
                  aria-label={`Move ${itemType} ${item.title} down`}
                  onClick={() => onMove(index, 1)}
                >
                  <ChevronDown className="h-4 w-4 text-[var(--color-text-muted)]" />
                </Button>
              </div>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
