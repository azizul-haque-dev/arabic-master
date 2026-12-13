"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  className?: string;
}

export function ContentDataTable<T>({
  columns,
  rows,
  rowKey,
  onRowClick,
  getRowHref,
  selectable,
  selectedIds,
  exitingRowIds,
  onToggleSelect,
  onToggleSelectAll,
  renderMobileCard,
}: {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  getRowHref?: (row: T) => string;
  selectable?: boolean;
  selectedIds?: Set<string>;
  exitingRowIds?: ReadonlySet<string>;
  onToggleSelect?: (id: string) => void;
  onToggleSelectAll?: () => void;
  renderMobileCard: (row: T) => React.ReactNode;
}) {
  const allSelected = selectable && rows.length > 0 && rows.every((r) => selectedIds?.has(rowKey(r)));

  return (
    <>
      {/* Desktop table */}
      <div className="hidden overflow-x-auto rounded-lg border border-border bg-white md:block">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 border-b border-border bg-background">
            <tr>
              {selectable ? (
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={onToggleSelectAll}
                    aria-label="Select all rows"
                    className="h-4 w-4 rounded border-border-strong accent-primary"
                  />
                </th>
              ) : null}
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    "px-4 py-3 text-xs font-medium text-text-muted",
                    col.className,
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const id = rowKey(row);
              const href = getRowHref?.(row);
              const isExiting = exitingRowIds?.has(id) ?? false;
              return (
                <tr
                  key={id}
                  onClick={(event) => {
                    if (
                      event.target instanceof Element &&
                      event.target.closest(
                        "a, button, input, select, textarea, [role='button']",
                      )
                    ) {
                      return;
                    }
                    onRowClick?.(row);
                  }}
                  className={cn(
                    "border-b border-border last:border-0 transition-[color,background-color,opacity,transform] duration-200 ease-in",
                    onRowClick && "cursor-pointer hover:bg-background",
                    isExiting && "pointer-events-none translate-x-2 opacity-0",
                  )}
                  aria-hidden={isExiting}
                >
                  {selectable ? (
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedIds?.has(id) ?? false}
                        onChange={() => onToggleSelect?.(id)}
                        aria-label="Select row"
                        className="h-4 w-4 rounded border-border-strong accent-primary"
                      />
                    </td>
                  ) : null}
                  {columns.map((col, index) => (
                    <td key={col.key} className={cn("px-4 py-3 align-middle", col.className)}>
                      {index === 0 && href ? (
                        <Link href={href} className="block" onClick={(event) => event.stopPropagation()}>
                          {col.cell(row)}
                        </Link>
                      ) : col.cell(row)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <ul className="flex min-w-0 flex-col gap-3 md:hidden">
        {rows.map((row) => {
          const id = rowKey(row);
          const href = getRowHref?.(row);
          const isExiting = exitingRowIds?.has(id) ?? false;
          return (
            <li
              key={id}
              onClick={(event) => {
                if (
                  event.target instanceof Element &&
                  event.target.closest(
                    "a, button, input, select, textarea, [role='button']",
                  )
                ) {
                  return;
                }
                onRowClick?.(row);
              }}
              className={cn(
                "min-w-0 rounded-lg border border-border bg-white p-4 transition-[opacity,transform] duration-200 ease-in",
                isExiting && "pointer-events-none translate-x-2 opacity-0",
              )}
              aria-hidden={isExiting}
            >
              {href ? (
                <Link href={href} className="block min-w-0" onClick={(event) => event.stopPropagation()}>
                  <div className="min-w-0 [overflow-wrap:anywhere] [&>*]:min-w-0">
                    {renderMobileCard(row)}
                  </div>
                </Link>
              ) : (
                <div className="min-w-0 [overflow-wrap:anywhere] [&>*]:min-w-0">
                  {renderMobileCard(row)}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
