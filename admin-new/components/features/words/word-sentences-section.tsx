"use client";

import Link from "next/link";
import { useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { ContentStatusBadge } from "@/components/shared/content-status-badge";
import { DeleteConfirmationDialog } from "@/components/shared/delete-confirmation-dialog";
import { Button } from "@/components/ui/button";
import type { Sentence } from "@/lib/types/content";

export function WordSentencesSection({
  sentences,
  onUnlinkSentence,
}: {
  sentences: Sentence[];
  onUnlinkSentence: (sentence: Sentence) => Promise<void>;
}) {
  const [sentenceToUnlink, setSentenceToUnlink] = useState<Sentence | null>(null);
  const [removingSentenceId, setRemovingSentenceId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleUnlinkSentence(sentence: Sentence) {
    if (removingSentenceId) return;
    setRemovingSentenceId(sentence.id);
    setError(null);

    try {
      await onUnlinkSentence(sentence);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to remove the sentence link.",
      );
    } finally {
      setRemovingSentenceId(null);
    }
  }

  return (
    <section className="rounded-lg border border-border bg-white p-5">
      <h2 className="font-heading text-sm font-semibold text-text">
        Sentences linked to this word
        <span className="ml-2 text-xs font-normal text-text-muted">
          {sentences.length}
        </span>
      </h2>
      <p className="mt-1 text-xs text-text-secondary">
        Sentences generated for or linked to this word appear here.
      </p>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-error-text">
          {error}
        </p>
      ) : null}
      {sentences.length > 0 ? (
        <ul className="mt-3 flex flex-col gap-2">
          {sentences.map((sentence) => (
            <li
              key={sentence.id}
              className="flex items-center gap-2 rounded-default border border-border px-3 py-2 transition-colors hover:border-primary"
            >
              <Link
                href={`/admin/sentences/${encodeURIComponent(sentence.id)}`}
                className="flex min-w-0 flex-1 items-center justify-between gap-3"
              >
                <span className="min-w-0">
                  <span dir="rtl" lang="ar" className="block font-arabic text-lg">
                    {sentence.arabicText}
                  </span>
                  <span className="mt-1 block truncate text-xs text-text-secondary">
                    {sentence.meaningEnglish}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-xs text-text-muted">
                    {sentence.sentenceKey}
                  </span>
                  <ContentStatusBadge status={sentence.status} />
                </span>
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Unlink sentence ${sentence.sentenceKey} from this word`}
                title="Unlink sentence"
                disabled={Boolean(removingSentenceId)}
                onClick={() => {
                  setError(null);
                  setSentenceToUnlink(sentence);
                }}
                className="shrink-0 text-text-muted hover:text-error-text"
              >
                {removingSentenceId === sentence.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                )}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-text-muted">
          No sentences are linked to this word yet.
        </p>
      )}
      <DeleteConfirmationDialog
        open={Boolean(sentenceToUnlink)}
        onOpenChange={(open) => {
          if (!open) setSentenceToUnlink(null);
        }}
        title="Remove sentence link?"
        description={`This will unlink "${sentenceToUnlink?.sentenceKey ?? "this sentence"}" from the word. The sentence itself will not be deleted.`}
        confirmLabel="Remove link"
        onConfirm={() => {
          if (sentenceToUnlink) {
            void handleUnlinkSentence(sentenceToUnlink);
          }
        }}
      />
    </section>
  );
}
