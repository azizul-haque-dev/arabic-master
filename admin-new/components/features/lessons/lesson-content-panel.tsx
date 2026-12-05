"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus, Trash2, ChevronUp, ChevronDown } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { DeleteConfirmationDialog } from "@/components/shared/delete-confirmation-dialog";
import type { LessonContentItem } from "@/lib/types/content";

type StatusFilter = "all" | "approved" | "not-approved";
type AudioFilter = "all" | "with" | "without";
type SentenceFilter = "all" | "with" | "without";

function parseStatusFilter(value: string | null): StatusFilter {
    return value === "approved" || value === "not-approved" ? value : "all";
}

function parseAudioFilter(value: string | null): AudioFilter {
    return value === "with" || value === "without" ? value : "all";
}

function parseSentenceFilter(value: string | null): SentenceFilter {
    return value === "with" || value === "without" ? value : "all";
}

function updateFilterUrl(key: string | undefined, value: string, defaultValue: string) {
    if (!key) return;

    const params = new URLSearchParams(window.location.search);
    if (value === defaultValue) params.delete(key);
    else params.set(key, value);

    const query = params.toString();
    const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl !== currentUrl) {
        window.history.replaceState(null, "", nextUrl);
    }
}

export function LessonContentPanel({
    items,
    maxRecommended,
    addLabel,
    pickerTitle,
    pickerDescription,
    renderPicker,
    renderPreview,
    onAdd,
    onRemove,
    onReorder,
    extraAction,
    reviewFilters = false,
    filterParamPrefix,
}: {
    /** Already filtered to a single content type and sorted by `order`. */
    items: LessonContentItem[];
    maxRecommended: number;
    addLabel: string;
    pickerTitle: string;
    pickerDescription: string;
    renderPicker: (onPick: (contentId: string) => void) => React.ReactNode;
    renderPreview: (contentId: string, item: LessonContentItem) => React.ReactNode;
    onAdd: (contentId: string) => void;
    onRemove: (itemId: string) => void;
    onReorder: (reordered: LessonContentItem[]) => void;
    extraAction?: React.ReactNode;
    reviewFilters?: boolean;
    filterParamPrefix?: "word" | "sentence";
}) {
    const searchParams = useSearchParams();
    const [addOpen, setAddOpen] = useState(false);
    const [itemToRemove, setItemToRemove] = useState<LessonContentItem | null>(null);
    const statusParam = filterParamPrefix ? `${filterParamPrefix}Status` : undefined;
    const audioParam = filterParamPrefix ? `${filterParamPrefix}Audio` : undefined;
    const sentenceParam = filterParamPrefix === "word" ? "wordSentence" : undefined;
    const statusFilter = parseStatusFilter(statusParam ? searchParams.get(statusParam) : null);
    const audioFilter = parseAudioFilter(audioParam ? searchParams.get(audioParam) : null);
    const sentenceFilter = parseSentenceFilter(
        sentenceParam ? searchParams.get(sentenceParam) : null,
    );

    const visibleItems = useMemo(
        () =>
            items.filter((item) => {
                if (statusFilter === "approved" && item.preview?.status !== "APPROVED") return false;
                if (statusFilter === "not-approved" && item.preview?.status === "APPROVED") return false;
                if (audioFilter === "with" && item.preview?.hasAudio !== true) return false;
                if (audioFilter === "without" && item.preview?.hasAudio === true) return false;
                if (
                    sentenceFilter === "with" &&
                    item.preview?.hasRelatedSentence !== true
                ) return false;
                if (
                    sentenceFilter === "without" &&
                    item.preview?.hasRelatedSentence !== false
                ) return false;
                return true;
            }),
        [items, statusFilter, audioFilter, sentenceFilter],
    );
    const filtersActive =
        statusFilter !== "all" || audioFilter !== "all" || sentenceFilter !== "all";

    function moveItem(index: number, direction: -1 | 1) {
        const target = index + direction;
        if (filtersActive || target < 0 || target >= items.length) return;
        const next = [...items];
        [next[index], next[target]] = [next[target], next[index]];
        onReorder(next.map((it, i) => ({ ...it, order: i + 1 })));
    }

    const overRecommended = items.length > maxRecommended;

    return (
        <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
                <p className="text-xs text-[var(--color-text-muted)]">
                    {items.length} / {maxRecommended} recommended
                </p>
                {overRecommended ? (
                    <span className="rounded-full bg-[var(--color-warning-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--color-warning-text)]">
                        Over the recommended count — still allowed
                    </span>
                ) : null}
            </div>
            {filtersActive ? (
                <p className="text-xs text-[var(--color-text-muted)]">
                    Showing {visibleItems.length} of {items.length} items
                </p>
            ) : null}

            {reviewFilters ? (
                <div className="flex flex-col gap-2 sm:flex-row">
                    <label className="flex flex-col gap-1 text-xs text-[var(--color-text-muted)]">
                        Approval
                        <select
                            aria-label="Filter by approval status"
                            value={statusFilter}
                            onChange={(event) => {
                                updateFilterUrl(
                                    statusParam,
                                    parseStatusFilter(event.target.value),
                                    "all",
                                );
                            }}
                            className="h-9 rounded-default border border-border-strong bg-white px-3 text-sm text-text"
                        >
                            <option value="all">All statuses</option>
                            <option value="approved">Approved</option>
                            <option value="not-approved">Not approved</option>
                        </select>
                    </label>
                    <label className="flex flex-col gap-1 text-xs text-[var(--color-text-muted)]">
                        Audio
                        <select
                            aria-label="Filter by audio"
                            value={audioFilter}
                            onChange={(event) => {
                                updateFilterUrl(
                                    audioParam,
                                    parseAudioFilter(event.target.value),
                                    "all",
                                );
                            }}
                            className="h-9 rounded-default border border-border-strong bg-white px-3 text-sm text-text"
                        >
                            <option value="all">All audio</option>
                            <option value="with">With audio</option>
                            <option value="without">Without audio</option>
                        </select>
                    </label>
                    {sentenceParam ? (
                        <label className="flex flex-col gap-1 text-xs text-[var(--color-text-muted)]">
                            Sentence link
                            <select
                                aria-label="Filter by linked sentence"
                                value={sentenceFilter}
                                onChange={(event) => {
                                    updateFilterUrl(
                                        sentenceParam,
                                        parseSentenceFilter(event.target.value),
                                        "all",
                                    );
                                }}
                                className="h-9 rounded-default border border-border-strong bg-white px-3 text-sm text-text"
                            >
                                <option value="all">All words</option>
                                <option value="with">With sentence</option>
                                <option value="without">Without sentence</option>
                            </select>
                        </label>
                    ) : null}
                </div>
            ) : null}

            {visibleItems.length === 0 ? (
                <div className="rounded-[var(--radius-default)] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-neutral-bg)] px-4 py-8 text-center text-sm text-[var(--color-text-muted)]">
                    {items.length === 0 ? "Nothing added yet." : "No items match these filters."}
                </div>
            ) : (
                <ol className="flex flex-col gap-2">
                    {visibleItems.map((item, index) => (
                        <li
                            key={item.id}
                            className="flex items-center gap-3 rounded-[var(--radius-default)] border border-[var(--color-border)] bg-white p-3"
                        >
                            <span className="w-5 flex-shrink-0 text-center text-xs font-semibold text-[var(--color-text-muted)]">
                                {item.order}
                            </span>
                            <div className="flex-1">{renderPreview(item.contentId, item)}</div>
                            <div className="flex flex-shrink-0 gap-1">
                                {!filtersActive ? (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => moveItem(index, -1)}
                                            disabled={index === 0}
                                            aria-label="Move up"
                                            className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-muted)] hover:bg-[var(--color-neutral-bg)] disabled:opacity-30"
                                        >
                                            <ChevronUp className="h-4 w-4" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => moveItem(index, 1)}
                                            disabled={index === items.length - 1}
                                            aria-label="Move down"
                                            className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-muted)] hover:bg-[var(--color-neutral-bg)] disabled:opacity-30"
                                        >
                                            <ChevronDown className="h-4 w-4" />
                                        </button>
                                    </>
                                ) : null}
                                <button
                                    type="button"
                                    onClick={() => setItemToRemove(item)}
                                    aria-label="Remove"
                                    className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-muted)] hover:bg-[var(--color-error-bg)] hover:text-[var(--color-error-text)]"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </div>
                        </li>
                    ))}
                </ol>
            )}

            <div className="flex flex-col gap-2 sm:flex-row">
                <button
                    type="button"
                    onClick={() => setAddOpen(true)}
                    className="flex flex-1 items-center justify-center gap-2 rounded-[var(--radius-default)] border border-dashed border-[var(--color-border-strong)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-primary)] transition-colors hover:bg-[var(--color-primary-light)]/15"
                >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    {addLabel}
                </button>
                {extraAction}
            </div>

            <Dialog open={addOpen} onOpenChange={setAddOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{pickerTitle}</DialogTitle>
                        <DialogDescription>{pickerDescription}</DialogDescription>
                    </DialogHeader>
                    {renderPicker((contentId) => {
                        onAdd(contentId);
                        setAddOpen(false);
                    })}
                </DialogContent>
            </Dialog>

            <DeleteConfirmationDialog
                open={Boolean(itemToRemove)}
                onOpenChange={(open) => {
                    if (!open) setItemToRemove(null);
                }}
                title="Remove content from lesson?"
                description="This removes the selected item only from this lesson. The underlying content will not be deleted."
                confirmLabel="Remove"
                onConfirm={() => {
                    if (itemToRemove) onRemove(itemToRemove.id);
                    setItemToRemove(null);
                }}
            />
        </div>
    );
}