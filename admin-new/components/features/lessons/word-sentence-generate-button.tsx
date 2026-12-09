"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Loader2, WandSparkles } from "lucide-react";
import { generateSentencesFromWordAction, getWordSentenceBatchJobStatusAction } from "@/actions/content/sentence-actions";
import { Button } from "@/components/ui/button";

export function WordSentenceGenerateButton({
  wordId,
  onCompleted,
}: {
  wordId: string;
  onCompleted: () => Promise<void>;
}) {
  const [jobId, setJobId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isGenerating = isSubmitting || jobId !== null;

  useEffect(() => {
    if (!jobId) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    async function checkStatus() {
      try {
        const result = await getWordSentenceBatchJobStatusAction(jobId);
        if (cancelled) return;
        if (!result.success) {
          setError(result.error);
          setJobId(null);
          return;
        }
        if (result.data.state === "failed") {
          setError(
            result.data.failedReason ||
              "Unable to generate 2 sentences for this word.",
          );
          setJobId(null);
          return;
        }
        if (result.data.state === "completed") {
          setIsComplete(true);
          setJobId(null);
          await onCompleted();
          return;
        }
        timer = setTimeout(() => void checkStatus(), 2000);
      } catch (cause) {
        if (cancelled) return;
        setError(
          cause instanceof Error
            ? cause.message
            : "Unable to check sentence generation status.",
        );
        setJobId(null);
      }
    }

    timer = setTimeout(() => void checkStatus(), 2000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [jobId, onCompleted]);

  async function handleGenerate() {
    if (isGenerating || isComplete) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const result = await generateSentencesFromWordAction(wordId);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setJobId(result.data.jobId);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to generate 2 sentences for this word.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isComplete) return null;

  const tooltip = isGenerating
    ? "Generating 2 sentences for this word..."
    : error
      ? `Could not generate sentences: ${error}`
      : "Generate 2 sentences for this word";

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="h-11 w-11 rounded-[var(--radius-sm)] text-[var(--color-primary)] hover:bg-[var(--color-primary-light)]/20"
      aria-label={tooltip}
      title={tooltip}
      disabled={isGenerating}
      onClick={() => void handleGenerate()}
    >
      {isGenerating ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : error ? (
        <AlertCircle className="h-4 w-4 text-[var(--color-error-text)]" aria-hidden="true" />
      ) : (
        <WandSparkles className="h-4 w-4" aria-hidden="true" />
      )}
    </Button>
  );
}
