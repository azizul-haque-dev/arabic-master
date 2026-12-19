"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, BookX, Trash2 } from "lucide-react";
import { ContentPageHeader } from "@/components/shared/content-page-header";
import { ContentSearch } from "@/components/shared/content-search";
import { ContentStatusFilter } from "@/components/shared/content-filters";
import { ContentDataTable, type DataTableColumn } from "@/components/shared/content-data-table";
import { ContentStatusBadge } from "@/components/shared/content-status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { DeleteConfirmationDialog } from "@/components/shared/delete-confirmation-dialog";
import { WordFormDialog } from "@/components/features/words/word-form-dialog";
import { EntityAudioGenerateButton } from "@/components/features/audio/entity-audio-generate-button";
import { EntityAudioPlayButton } from "@/components/features/audio/entity-audio-play-button";
import { Pagination } from "@/components/shared/pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ArabicEntity, ContentStatus, Word, WordFormValues } from "@/lib/types/content";
import { WORD_TYPE_LABEL } from "@/lib/types/content";
import { useRole } from "@/lib/role-context";
import {
  createWordAction,
  deleteWordAction,
  generateWordAction,
  generateWordListAction,
  getWordAction,
  listWordsAction,
} from "@/actions/content/word-actions";
import { buildWordPayload } from "@/lib/words/api";
import { cn } from "@/lib/utils";

const PAGE_LIMIT = 20;
const CONTENT_STATUSES: ContentStatus[] = ["DRAFT", "IN_REVIEW", "APPROVED", "PUBLISHED", "REJECTED", "ARCHIVED"];

function replaceWordListUrl(updates: Partial<Record<"page" | "search" | "status" | "sort" | "audio", string | undefined>>, resetPage = true) {
  const params = new URLSearchParams(window.location.search);
  if (resetPage) params.delete("page");
  for (const [key, value] of Object.entries(updates)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  const query = params.toString();
  const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
  if (nextUrl !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
    window.history.replaceState(null, "", nextUrl);
  }
}

export function WordListView({
  initialWords = [],
  initialMeta = { page: 1, limit: PAGE_LIMIT, total: initialWords.length, totalPages: 1 },
}: {
  initialWords?: Word[];
  initialMeta?: { page: number; limit: number; total: number; totalPages: number };
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { role } = useRole();

  const [words, setWords] = useState<Word[]>(initialWords);
  const rawPage = Number(searchParams.get("page"));
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const [total, setTotal] = useState(initialMeta.total);
  const [totalPages, setTotalPages] = useState(initialMeta.totalPages);
  const [refreshToken, setRefreshToken] = useState(0);

  const search = searchParams.get("search") ?? "";
  const status = CONTENT_STATUSES.find((value) => value === searchParams.get("status"));
  const statusFilter = new Set<ContentStatus>(status ? [status] : []);
  const sort = searchParams.get("sort") === "asc" ? "asc" : "desc";
  const audioValue = searchParams.get("audio");
  const audio = audioValue === "with" || audioValue === "without" ? audioValue : undefined;
  const searchParamsString = searchParams.toString();
  const [createOpen, setCreateOpen] = useState(false);
  const [generateOpen, setGenerateOpen] = useState(false);

  const [generationQuery, setGenerationQuery] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatingAction, setGeneratingAction] = useState<"single" | "list" | null>(null);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [generationMessage, setGenerationMessage] = useState<string | null>(null);
  const [generationPendingId, setGenerationPendingId] = useState<string | null>(null);
  const [generationCheck, setGenerationCheck] = useState(0);

  const [deleteTarget, setDeleteTarget] = useState<Word | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const firstListEffect = useRef(true);

  const parsedBatchQueries = generationQuery
    .split(/[\n,]+/)
    .map((q) => q.trim())
    .filter((q) => q.length > 0);
  const parsedBatchCount = parsedBatchQueries.length;

  useEffect(() => {
    if (firstListEffect.current) {
      firstListEffect.current = false;
      return;
    }
    let active = true;
    setIsLoading(true);
    setError(null);

    listWordsAction({
      page,
      limit: PAGE_LIMIT,
      search: search.trim() || undefined,
      status,
      sort,
      audio,
    })
      .then((result) => {
        if (!active) return;
        if (result.success) {
          setWords(result.data.items);
          setTotal(result.data.meta.total);
          setTotalPages(result.data.meta.totalPages);
          if (page > Math.max(1, result.data.meta.totalPages)) {
            replaceWordListUrl({ page: result.data.meta.totalPages > 1 ? String(result.data.meta.totalPages) : undefined }, false);
          }
        } else {
          setError(result.error);
          setWords([]);
          setTotal(0);
          setTotalPages(1);
        }
      })
      .catch(() => {
        if (!active) return;
        setError("Unable to load words. Please try again.");
        setWords([]);
        setTotal(0);
        setTotalPages(1);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, search, status, sort, audio, searchParamsString, refreshToken]);

  useEffect(() => {
    if (!generationPendingId) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;

    async function checkGeneration(id: string) {
      try {
        const result = await getWordAction(id);
        if (!active) return;
        if (!result.success) {
          setGenerationMessage(result.error);
          return;
        }
        const word = result.data;
        if (word.meaningEnglish.trim() && word.meaningBangla.trim()) {
          setGenerationMessage(`AI generation completed for ${word.wordKey}.`);
          setGenerationPendingId(null);
          setRefreshToken((value) => value + 1);
          return;
        }
        attempts += 1;
        if (attempts >= 20) {
          setGenerationMessage(
            `Generation is still processing for ${word.wordKey}. Check again shortly.`,
          );
          return;
        }
        timer = setTimeout(() => void checkGeneration(id), 3000);
      } catch (cause) {
        if (!active) return;
        setGenerationMessage(
          `Could not confirm the generation status${cause instanceof Error ? `: ${cause.message}` : "."} The job may still be processing.`,
        );
      }
    }

    timer = setTimeout(() => void checkGeneration(generationPendingId), 1500);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [generationPendingId, generationCheck]);

  async function handleCreate(entity: ArabicEntity, values: WordFormValues) {
    const result = await createWordAction(buildWordPayload(values, entity));
    if (!result.success) throw new Error(result.error);
    setRefreshToken((value) => value + 1);
  }

  async function handleGenerateSingle() {
    if (isGenerating || !generationQuery.trim()) return;
    setIsGenerating(true);
    setGeneratingAction("single");
    setGenerationError(null);
    try {
      const result = await generateWordAction(generationQuery.trim());
      if (!result.success) {
        setGenerationError(result.error);
        return;
      }
      const queued = result.data;
      if (queued.meaningEnglish.trim() && queued.meaningBangla.trim()) {
        setGenerationMessage(`Word ${queued.wordKey} is ready.`);
        setGenerationPendingId(null);
      } else {
        setGenerationPendingId(queued.id);
        setGenerationMessage(`AI generation queued for ${queued.wordKey}.`);
      }
      setGenerationQuery("");
      setGenerateOpen(false);
      setRefreshToken((value) => value + 1);
    } catch (cause) {
      setGenerationError(
        cause instanceof Error ? cause.message : "Unable to queue word generation.",
      );
    } finally {
      setIsGenerating(false);
      setGeneratingAction(null);
    }
  }

  async function handleGenerateList() {
    if (parsedBatchCount === 0) {
      setGenerationError("Please enter at least one word.");
      return;
    }
    if (parsedBatchCount > 25) {
      setGenerationError("You can generate up to 25 words in a single batch.");
      return;
    }

    setIsGenerating(true);
    setGeneratingAction("list");
    setGenerationError(null);
    try {
      const result = await generateWordListAction(parsedBatchQueries);
      if (!result.success) {
        setGenerationError(result.error);
        return;
      }

      const results = result.data;
      const queuedCount = results.filter((r) => r.queued).length;
      const failedCount = results.filter((r) => !r.success).length;

      if (failedCount > 0) {
        setGenerationMessage(
          `Batch submitted: ${results.length - failedCount} succeeded (${queuedCount} queued in background), ${failedCount} failed.`,
        );
      } else {
        setGenerationMessage(
          `Batch submitted: ${results.length} words queued for background AI processing.`,
        );
      }

      setGenerationQuery("");
      setGenerateOpen(false);
      setRefreshToken((value) => value + 1);
    } catch (cause) {
      setGenerationError(
        cause instanceof Error ? cause.message : "Unable to queue batch word generation.",
      );
    } finally {
      setIsGenerating(false);
      setGeneratingAction(null);
    }
  }

  async function handleDelete(word: Word) {
    const result = await deleteWordAction(word.id);
    if (result.success) {
      setDeleteTarget(null);
      setRefreshToken((value) => value + 1);
    } else {
      setError(result.error);
    }
  }

  const columns: DataTableColumn<Word>[] = [
    {
      key: "arabic",
      header: "Arabic",
      cell: (w) => (
        <div>
          <p dir="rtl" lang="ar" className="font-arabic text-lg leading-relaxed text-text">
            {w.arabicText}
          </p>
          <p className="text-xs text-text-muted">{w.wordKey}</p>
        </div>
      ),
    },
    {
      key: "meaning",
      header: "Meaning",
      cell: (w) => (
        <div>
          <p className="text-text">{w.meaningEnglish}</p>
          <p className="font-bengali text-xs text-text-muted">
            {w.meaningBangla}
          </p>
        </div>
      ),
    },
    {
      key: "type",
      header: "Type",
      cell: (w) => <Badge className="bg-neutral-bg text-neutral-text">{WORD_TYPE_LABEL[w.wordType]}</Badge>,
    },
    {
      key: "category",
      header: "Category",
      cell: (w) => <span className="text-text-secondary">{w.category}</span>,
    },
    {
      key: "status",
      header: "Status",
      cell: (w) => <ContentStatusBadge status={w.status} />,
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      cell: (w) => (
        <div className="flex justify-end gap-1" onClick={(ev) => ev.stopPropagation()}>
          {w.hasDefaultAudio ? (
            <EntityAudioPlayButton
              entityId={w.entityId}
              entityLabel={`word ${w.wordKey}`}
            />
          ) : (
            <EntityAudioGenerateButton
              entityId={w.entityId}
              entityLabel={`word ${w.wordKey}`}
              status={w.status}
              directGenerateVoice="A"
            />
          )}
          {role === "ADMIN" ? (
            <Button variant="ghost" size="icon" aria-label={`Delete ${w.wordKey}`} onClick={() => setDeleteTarget(w)}>
              <Trash2 className="h-4 w-4 text-text-muted" />
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <ContentPageHeader
        title="Words"
        description="Learner-facing vocabulary. Every word reuses a canonical Arabic Entity instead of storing its own Arabic text."
        primaryAction={
          <div className="flex gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setGenerationError(null);
                setGenerateOpen(true);
              }}
            >
              Generate with AI
            </Button>
            <Button onClick={() => setCreateOpen(true)} className="create-action-button">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create word
            </Button>
          </div>
        }
      />

      {generationMessage ? (
        <div role="status" className="flex items-center justify-between gap-3 rounded-default border border-border bg-white p-3 text-sm text-text-secondary">
          <span>{generationMessage}</span>
          {generationPendingId ? (
            <Button variant="secondary" size="sm" onClick={() => setGenerationCheck((value) => value + 1)}>
              Check status
            </Button>
          ) : null}
        </div>
      ) : null}
      {generationError ? <p role="alert" className="text-sm text-error-text">{generationError}</p> : null}

      {error ? (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-default border border-error/20 bg-error-bg p-3 text-sm text-error-text">
          <span>{error}</span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setRefreshToken((value) => value + 1)}
          >
            Retry
          </Button>
        </div>
      ) : null}

      {isLoading ? <div className="text-sm text-text-muted">Loading words…</div> : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <ContentSearch
            value={search}
            onChange={(value) => {
              if (value !== search) replaceWordListUrl({ search: value.trim() ? value : undefined });
            }}
            placeholder="Search Arabic, English, Bangla, category..."
          />
          <ContentStatusFilter
            selected={statusFilter}
            onChange={(value) => {
              replaceWordListUrl({ status: value.values().next().value });
            }}
            options={CONTENT_STATUSES}
            singleSelection
          />
          <label className="sr-only" htmlFor="word-sort-filter">Sort words by created date</label>
          <select id="word-sort-filter" aria-label="Sort words by created date" className="h-9 rounded-default border border-border-strong bg-white px-3 text-sm text-text" value={sort} onChange={(event) => replaceWordListUrl({ sort: event.target.value === "desc" ? undefined : event.target.value })}>
            <option value="desc">Newest first (DESC)</option><option value="asc">Oldest first (ASC)</option>
          </select>
          <label className="sr-only" htmlFor="word-audio-filter">Filter words by audio</label>
          <select id="word-audio-filter" aria-label="Filter words by audio" className="h-9 rounded-default border border-border-strong bg-white px-3 text-sm text-text" value={audio ?? "all"} onChange={(event) => replaceWordListUrl({ audio: event.target.value === "all" ? undefined : event.target.value })}>
            <option value="all">All audio</option><option value="with">With audio</option><option value="without">Without audio</option>
          </select>
        </div>
        <p className="text-xs text-text-muted">
          {total} {total === 1 ? "word" : "words"}
        </p>
      </div>

      {!error && words.length === 0 ? (
        <EmptyState
          icon={BookX}
          title="No matching words found"
          description="Try adjusting your search or filters, or create a new word to get started."
          action={
            <Button onClick={() => setCreateOpen(true)} className="create-action-button">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create word
            </Button>
          }
        />
      ) : words.length > 0 ? (
        <ContentDataTable
          columns={columns}
          rows={words}
          rowKey={(w) => w.id}
          getRowHref={(w) => `/admin/words/${w.id}`}
          onRowClick={(w) => router.push(`/admin/words/${w.id}`)}
          renderMobileCard={(w) => (
            <div className="flex flex-col gap-2">
              <div className="flex items-start justify-between">
                <div>
                  <p dir="rtl" lang="ar" className="font-arabic text-xl text-text">
                    {w.arabicText}
                  </p>
                  <p className="text-xs text-text-muted">{w.wordKey}</p>
                </div>
                <ContentStatusBadge status={w.status} />
              </div>
              <p className="text-sm text-text">{w.meaningEnglish}</p>
              <div className="flex items-center justify-between text-xs text-text-muted">
                <span>{WORD_TYPE_LABEL[w.wordType]}</span>
                <span>{w.category}</span>
              </div>
            </div>
          )}
        />
      ) : null}

      {words.length > 0 ? (
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          totalItems={total}
          pageSize={PAGE_LIMIT}
          itemName="words"
          isLoading={isLoading}
          onPageChange={(newPage) => {
            if (newPage !== page) {
              replaceWordListUrl({ page: newPage > 1 ? String(newPage) : undefined }, false);
            }
          }}
        />
      ) : null}

      <WordFormDialog open={createOpen} onOpenChange={setCreateOpen} onSave={handleCreate} />

      <Dialog open={generateOpen} onOpenChange={(open) => !isGenerating && setGenerateOpen(open)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Generate word with AI</DialogTitle>
            <DialogDescription>
              Enter Arabic words only. Generate one word or a batch (one word per line or comma-separated); no context or translation is used.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <label htmlFor="word-ai-query" className="text-sm font-medium text-text">
                Arabic words
              </label>
              {parsedBatchCount > 1 ? (
                <span
                  className={cn(
                    "text-xs font-medium",
                    parsedBatchCount > 25 ? "text-error-text" : "text-text-muted",
                  )}
                >
                  {parsedBatchCount} / 25 words detected
                </span>
              ) : null}
            </div>
            <textarea
              id="word-ai-query"
              value={generationQuery}
              onChange={(event) => setGenerationQuery(event.target.value)}
              rows={5}
              className="w-full rounded-default border border-border-strong bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/10"
              placeholder={"Enter a single word (e.g. علبة) or multiple words:\nواحد\nاثنين\nثلاثة"}
            />
            {generationError ? <p role="alert" className="text-sm text-error-text">{generationError}</p> : null}
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <Button
                variant="ghost"
                disabled={isGenerating}
                onClick={() => setGenerateOpen(false)}
              >
                Cancel
              </Button>
              <Button
                variant="outline"
                disabled={!generationQuery.trim() || isGenerating}
                onClick={() => void handleGenerateList()}
              >
                {isGenerating && generatingAction === "list"
                  ? "Queueing…"
                  : `Generate List${parsedBatchCount > 1 ? ` (${parsedBatchCount})` : ""}`}
              </Button>
              <Button
                disabled={!generationQuery.trim() || isGenerating}
                onClick={() => void handleGenerateSingle()}
              >
                {isGenerating && generatingAction === "single"
                  ? "Queueing…"
                  : "Generate One"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <DeleteConfirmationDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete this word?"
        description="This action cannot be undone. The underlying Arabic Entity is not affected."
        onConfirm={() => deleteTarget && void handleDelete(deleteTarget)}
      />
    </div>
  );
}
