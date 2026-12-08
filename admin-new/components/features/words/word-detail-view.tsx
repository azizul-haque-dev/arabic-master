"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronRight,
  Pencil,
  XCircle,
  Loader2,
  RotateCcw,
} from "lucide-react";
import { ContentStatusBadge } from "@/components/shared/content-status-badge";
import { ActionResultDialog } from "@/components/shared/action-result-dialog";
import { BanglaPronunciationConvertButton } from "@/components/shared/bangla-pronunciation-convert-button";
import { CopyArabicTextButton } from "@/components/shared/copy-arabic-text-button";
import { RejectionDialog } from "@/components/shared/rejection-dialog";
import { WordFormDialog } from "@/components/features/words/word-form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  getWordAction,
  getWordAiJobStatusAction,
  regenerateWordAction,
  regenerateWordBanglaPronunciationAction,
  regenerateWordUsageAction,
  updateWordAction,
  updateWordStatusAction,
} from "@/actions/content/word-actions";
import {
  getSentenceAction,
  getWordSentenceBatchJobStatusAction,
  generateSentencesFromWordAction,
  updateSentenceAction,
} from "@/actions/content/sentence-actions";
import type {
  ArabicEntity,
  ContentStatus,
  Sentence,
  Word,
  WordFormValues,
} from "@/lib/types/content";
import type { WordUsageRegenerationInput } from "@/lib/content/validation";
import { WORD_TYPE_LABEL } from "@/lib/types/content";
import { useRole } from "@/lib/role-context";
import { buildWordUpdatePayload } from "@/lib/words/api";
import { useRouter } from "next/navigation";
import { EntityAudioPanel } from "@/components/features/audio/entity-audio-panel";
import { WordSentencesSection } from "@/components/features/words/word-sentences-section";
import { RelationshipPanel } from "@/components/features/arabic-entities/relationship-panel";
import { checkAudioPermission } from "@/lib/audio/permissions";
import { containsRegionalUsageKeyword } from "@/lib/content/regional-usage-keywords";
import { refetchAfterSave } from "@/lib/content/refetch-after-save";

export function WordDetailView({
  initialWord,
  initialSentences,
  initialEntity,
}: {
  initialWord: Word;
  initialSentences: Sentence[];
  initialEntity: ArabicEntity | null;
}) {
  const router = useRouter();
  const { role } = useRole();
  const [word, setWord] = useState(initialWord);
  const [editOpen, setEditOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [targetStatus, setTargetStatus] = useState<ContentStatus>(
    role === "ADMIN" ? "APPROVED" : word.status,
  );
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const allowedStatusOptions: { value: ContentStatus; label: string }[] =
    role === "ADMIN"
      ? [
          { value: "DRAFT", label: "Draft" },
          { value: "IN_REVIEW", label: "In Review" },
          { value: "APPROVED", label: "Approved" },
          { value: "PUBLISHED", label: "Published" },
          { value: "REJECTED", label: "Rejected" },
          { value: "ARCHIVED", label: "Archived" },
        ]
      : [
          { value: "DRAFT", label: "Draft" },
          { value: "IN_REVIEW", label: "In Review" },
        ];

  async function setStatus(status: ContentStatus, rejectionReason?: string) {
    setIsUpdatingStatus(true);
    try {
      const res = await updateWordStatusAction(word.id, status, rejectionReason);
      if (res.success) {
        const refreshed = await refetchAfterSave(res.data, () =>
          getWordAction(word.id),
        );
        setWord(refreshed.data);
        setTargetStatus(refreshed.data.status);
        if (refreshed.refreshError) {
          alert(`Status saved, but the latest data could not be loaded: ${refreshed.refreshError}`);
        }
        router.refresh();
      } else {
        alert(res.error);
        setTargetStatus(word.status);
      }
    } finally {
      setIsUpdatingStatus(false);
    }
  }
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateMessage, setGenerateMessage] = useState<string | null>(null);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [isGeneratingSentences, setIsGeneratingSentences] = useState(false);
  const [linkedSentences, setLinkedSentences] = useState(initialSentences);
  const [sentenceGenerationJobId, setSentenceGenerationJobId] = useState<
    string | null
  >(null);
  const [sentenceGenerationMessage, setSentenceGenerationMessage] = useState<
    string | null
  >(null);
  const [sentenceGenerationError, setSentenceGenerationError] = useState<
    string | null
  >(null);
  const [isRegeneratingUsage, setIsRegeneratingUsage] = useState(false);
  const [usageDialogOpen, setUsageDialogOpen] = useState(false);
  const [usageContextMode, setUsageContextMode] =
    useState<WordUsageRegenerationInput["contextMode"]>("with-context");
  const [usageMessage, setUsageMessage] = useState<string | null>(null);
  const [usageError, setUsageError] = useState<string | null>(null);
  const [isRegeneratingBanglaPronunciation, setIsRegeneratingBanglaPronunciation] =
    useState(false);
  const [pronunciationMessage, setPronunciationMessage] = useState<string | null>(
    null,
  );
  const [pronunciationError, setPronunciationError] = useState<string | null>(null);
  const [convertingBanglaField, setConvertingBanglaField] = useState<
    "pronunciationBn" | "feminineBn" | null
  >(null);
  const [conversionResult, setConversionResult] = useState<{
    title: string;
    description: string;
  } | null>(null);
  const autoRegenerateUsageStarted = useRef(false);

  useEffect(() => {
    if (!sentenceGenerationJobId) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    const pollBatchStatus = async () => {
      try {
        const status =
          await getWordSentenceBatchJobStatusAction(sentenceGenerationJobId);
        if (cancelled) return;
        if (!status.success) {
          setSentenceGenerationError(status.error);
          setSentenceGenerationMessage(null);
          setIsGeneratingSentences(false);
          setSentenceGenerationJobId(null);
          return;
        }

        if (status.data.state === "failed") {
          setSentenceGenerationError(
            status.data.failedReason ||
              "Unable to generate both sentences for this word.",
          );
          setSentenceGenerationMessage(null);
          setIsGeneratingSentences(false);
          setSentenceGenerationJobId(null);
          return;
        }

        if (status.data.state === "completed") {
          const results = await Promise.all(
            status.data.sentenceIds.map((id) => getSentenceAction(id)),
          );
          if (cancelled) return;

          const failedResult = results.find((result) => !result.success);
          if (failedResult && !failedResult.success) {
            setSentenceGenerationError(failedResult.error);
            setSentenceGenerationMessage(null);
            setIsGeneratingSentences(false);
            setSentenceGenerationJobId(null);
            return;
          }

          const sentences = results.flatMap((result) =>
            result.success ? [result.data] : [],
          );
          setLinkedSentences((current) => {
            const byId = new Map(current.map((sentence) => [sentence.id, sentence]));
            for (const sentence of sentences) byId.set(sentence.id, sentence);
            return [...byId.values()];
          });
          setSentenceGenerationMessage("Two sentences are ready.");
          setIsGeneratingSentences(false);
          setSentenceGenerationJobId(null);
          router.refresh();
          return;
        }

        setSentenceGenerationMessage(
          status.data.state === "waiting"
            ? "Two sentences are queued for background generation…"
            : "Generating two sentences in the background…",
        );
        timer = setTimeout(() => void pollBatchStatus(), 2000);
      } catch (error) {
        if (cancelled) return;
        setSentenceGenerationError(
          error instanceof Error
            ? error.message
            : "Unable to check sentence-generation progress.",
        );
        setSentenceGenerationMessage(null);
        setIsGeneratingSentences(false);
        setSentenceGenerationJobId(null);
      }
    };

    timer = setTimeout(() => void pollBatchStatus(), 2000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [router, sentenceGenerationJobId]);

  async function handleSave(entity: ArabicEntity, values: WordFormValues) {
    const result = await updateWordAction(word.id, buildWordUpdatePayload(values));
    if (!result.success) throw new Error(result.error);
    const savedWord = {
      ...word,
      ...result.data,
      entityId: entity.id,
      arabicText: entity.arabicText,
    };
    const refreshed = await refetchAfterSave(savedWord, () =>
      getWordAction(word.id),
    );
    setWord(refreshed.data);
    if (refreshed.refreshError) {
      alert(`Word saved, but the latest data could not be loaded: ${refreshed.refreshError}`);
    }
    router.refresh();
  }

  async function handleConvertBanglaField(
    field: "pronunciationBn" | "feminineBn",
    value: string,
  ) {
    if (convertingBanglaField) return;
    const currentValue =
      field === "pronunciationBn" ? word.pronunciationBangla : word.feminineBangla;
    if (value === currentValue) return;

    setConvertingBanglaField(field);
    try {
      const result = await updateWordAction(word.id, { [field]: value });
      if (!result.success) {
        setConversionResult({
          title: "Unable to save converted pronunciation",
          description: result.error,
        });
        return;
      }

      const refreshed = await refetchAfterSave(
        { ...word, ...result.data },
        () => getWordAction(word.id),
      );
      setWord(refreshed.data);
      if (refreshed.refreshError) {
        setConversionResult({
          title: "Converted pronunciation saved",
          description: `The change was saved, but the latest data could not be loaded: ${refreshed.refreshError}`,
        });
      }
      router.refresh();
    } catch (cause) {
      setConversionResult({
        title: "Unable to save converted pronunciation",
        description:
          cause instanceof Error
            ? cause.message
            : "The converted pronunciation could not be saved.",
      });
    } finally {
      setConvertingBanglaField(null);
    }
  }

  async function handleGenerateSentences() {
    if (isGeneratingSentences || linkedSentences.length > 0) return;
    setIsGeneratingSentences(true);
    setSentenceGenerationError(null);
    setSentenceGenerationMessage(null);
    let queued = false;
    try {
      const result = await generateSentencesFromWordAction(word.id);
      if (!result.success) {
        setSentenceGenerationError(result.error);
        return;
      }
      queued = true;
      setSentenceGenerationJobId(result.data.jobId);
      setSentenceGenerationMessage(
        "Two sentences queued. Generation will continue in the background.",
      );
    } catch (error) {
      setSentenceGenerationError(
        error instanceof Error
          ? error.message
          : "Unable to generate sentences for this word.",
      );
    } finally {
      if (!queued) setIsGeneratingSentences(false);
    }
  }

  async function handleUnlinkSentence(sentence: Sentence) {
    const result = await updateSentenceAction(sentence.id, {
      relatedWordId: null,
    });
    if (!result.success) throw new Error(result.error);

    setLinkedSentences((current) =>
      current.filter((linkedSentence) => linkedSentence.id !== sentence.id),
    );
    router.refresh();
  }

  async function handleRegenerate() {
    if (isGenerating) return;
    setIsGenerating(true);
    setGenerateError(null);
    setGenerateMessage("AI generation queued in background. Fetching updated content…");

    try {
      const result = await regenerateWordAction(word.id);
      if (!result.success) {
        setGenerateError(result.error);
        setGenerateMessage(null);
        return;
      }

      for (let attempt = 0; attempt < 30; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        const status = await getWordAiJobStatusAction(result.data.jobId);
        if (!status.success) {
          setGenerateError(status.error);
          setGenerateMessage(null);
          return;
        }
        if (status.data.state === "failed") {
          setGenerateError(
            status.data.failedReason || "AI could not regenerate this word.",
          );
          setGenerateMessage(null);
          return;
        }
        if (status.data.state === "completed") {
          const fresh = await getWordAction(word.id);
          if (!fresh.success) {
            setGenerateError(fresh.error);
            setGenerateMessage(null);
            return;
          }
          setWord(fresh.data);
          setGenerateMessage("AI generation completed successfully!");
          router.refresh();
          return;
        }
      }

      setGenerateMessage(
        "Generation is still running in the background. Please refresh in a moment.",
      );
    } catch (cause) {
      setGenerateError(
        cause instanceof Error ? cause.message : "Failed to queue AI generation.",
      );
      setGenerateMessage(null);
    } finally {
      setIsGenerating(false);
    }
  }

  const handleRegenerateUsage = useCallback(async (
    contextMode: WordUsageRegenerationInput["contextMode"],
  ) => {
    if (isRegeneratingUsage || isGenerating) return;
    setIsRegeneratingUsage(true);
    setUsageMessage("Usage regeneration queued. Waiting for the updated content…");
    setUsageError(null);

    try {
      const input: WordUsageRegenerationInput =
        contextMode === "with-context"
          ? {
              contextMode,
              arabicText: word.arabicText,
              meaningEn: word.meaningEnglish,
              meaningBn: word.meaningBangla,
              pronunciationEn: word.pronunciationEnglish,
              pronunciationBn: word.pronunciationBangla,
              feminineEn: word.feminineEnglish,
              feminineBn: word.feminineBangla,
            }
          : { contextMode, arabicText: word.arabicText };
      const queued = await regenerateWordUsageAction(word.id, input);
      if (!queued.success) {
        setUsageMessage(null);
        setUsageError(queued.error);
        return;
      }

      for (let attempt = 0; attempt < 30; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        const status = await getWordAiJobStatusAction(queued.data.jobId);
        if (!status.success) {
          setUsageMessage(null);
          setUsageError(status.error);
          return;
        }
        if (status.data.state === "failed") {
          setUsageMessage(null);
          setUsageError(
            status.data.failedReason || "AI could not regenerate this usage text.",
          );
          return;
        }
        if (status.data.state === "completed") {
          const fresh = await getWordAction(word.id);
          if (!fresh.success) {
            setUsageMessage(null);
            setUsageError(fresh.error);
            return;
          }
          setWord(fresh.data);
          setUsageMessage("When-to-use text regenerated successfully.");
          router.refresh();
          return;
        }
      }

      setUsageMessage(
        "Regeneration is still running in the background. Refresh this page shortly.",
      );
    } catch (cause) {
      setUsageMessage(null);
      setUsageError(
        cause instanceof Error ? cause.message : "Unable to regenerate usage text.",
      );
    } finally {
      setIsRegeneratingUsage(false);
    }
  }, [isGenerating, isRegeneratingUsage, router, word]);

  const handleRegenerateBanglaPronunciation = useCallback(async () => {
    if (
      isGenerating ||
      isRegeneratingUsage ||
      isRegeneratingBanglaPronunciation
    ) {
      return;
    }

    setIsRegeneratingBanglaPronunciation(true);
    setPronunciationMessage(
      "Bangla pronunciation regeneration queued. Waiting for the updated content…",
    );
    setPronunciationError(null);

    try {
      const queued = await regenerateWordBanglaPronunciationAction(word.id);
      if (!queued.success) {
        setPronunciationMessage(null);
        setPronunciationError(queued.error);
        return;
      }

      for (let attempt = 0; attempt < 30; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        const status = await getWordAiJobStatusAction(queued.data.jobId);
        if (!status.success) {
          setPronunciationMessage(null);
          setPronunciationError(status.error);
          return;
        }
        if (status.data.state === "failed") {
          setPronunciationMessage(null);
          setPronunciationError(
            status.data.failedReason ||
              "AI could not regenerate the Bangla pronunciation.",
          );
          return;
        }
        if (status.data.state === "completed") {
          const fresh = await getWordAction(word.id);
          if (!fresh.success) {
            setPronunciationMessage(null);
            setPronunciationError(fresh.error);
            return;
          }
          setWord(fresh.data);
          setPronunciationMessage("Bangla pronunciation regenerated successfully.");
          router.refresh();
          return;
        }
      }

      setPronunciationMessage(
        "Regeneration is still running in the background. Refresh this page shortly.",
      );
    } catch (cause) {
      setPronunciationMessage(null);
      setPronunciationError(
        cause instanceof Error
          ? cause.message
          : "Unable to regenerate Bangla pronunciation.",
      );
    } finally {
      setIsRegeneratingBanglaPronunciation(false);
    }
  }, [
    isGenerating,
    isRegeneratingBanglaPronunciation,
    isRegeneratingUsage,
    router,
    word.id,
  ]);

  useEffect(() => {
    if (
      autoRegenerateUsageStarted.current ||
      !containsRegionalUsageKeyword(
        initialWord.whenToUseEnglish,
        initialWord.whenToUseBangla,
      )
    ) {
      return;
    }

    autoRegenerateUsageStarted.current = true;
    void handleRegenerateUsage("with-context");
  }, [
    handleRegenerateUsage,
    initialWord.whenToUseBangla,
    initialWord.whenToUseEnglish,
  ]);

  return (
    <div className="@container flex min-w-0 flex-col gap-6">
      <nav className="flex items-center gap-1.5 text-xs text-text-muted" aria-label="Breadcrumb">
        <Link href="/admin/words" className="hover:text-text">
          Words
        </Link>
        <ChevronRight className="h-3 w-3" aria-hidden="true" />
        <span className="text-text-secondary">{word.wordKey}</span>
      </nav>

      <div className="flex flex-col gap-4 @3xl:flex-row @3xl:items-start @3xl:justify-between">
        <div className="min-w-0">
          <div className="flex items-start gap-2">
            <p dir="rtl" lang="ar" className="font-arabic text-4xl leading-relaxed text-text">
              {word.arabicText}
            </p>
            <CopyArabicTextButton text={word.arabicText} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-xs text-text-muted">Word · {word.wordKey}</span>
            <ContentStatusBadge status={word.status} />
            <Badge className="bg-neutral-bg text-neutral-text">
              {WORD_TYPE_LABEL[word.wordType]}
            </Badge>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            disabled={
              isGenerating ||
              isRegeneratingUsage ||
              isRegeneratingBanglaPronunciation ||
              isGeneratingSentences
            }
            onClick={() => void handleRegenerate()}
          >
            {isGenerating ? "Generating with AI…" : "Generate with AI"}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={
              isGenerating ||
              isRegeneratingUsage ||
              isRegeneratingBanglaPronunciation ||
              isGeneratingSentences ||
              linkedSentences.length > 0
            }
            onClick={() => void handleGenerateSentences()}
          >
            {isGeneratingSentences ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : null}
            {isGeneratingSentences ? "Generating 2 sentences…" : "Generate 2 sentences"}
          </Button>
          <Button variant="secondary" onClick={() => setEditOpen(true)}>
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit
          </Button>
        </div>
      </div>

      {generateMessage ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-default border border-border bg-white p-3 text-sm text-text-secondary"
        >
          <span>{generateMessage}</span>
        </div>
      ) : null}
      {generateError ? (
        <p role="alert" className="text-sm text-error-text">
          {generateError}
        </p>
      ) : null}
      {sentenceGenerationError ? (
        <p role="alert" className="text-sm text-error-text">
          {sentenceGenerationError}
        </p>
      ) : null}
      {sentenceGenerationMessage ? (
        <p role="status" className="text-sm text-text-secondary">
          {sentenceGenerationMessage}
        </p>
      ) : null}
      {word.status === "REJECTED" && word.rejectionReason ? (
        <div className="flex gap-2.5 rounded-default border border-error/20 bg-error-bg p-3.5 text-sm text-error-text">
          <XCircle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
          <div>
            <p className="font-medium">Reason for rejection</p>
            <p className="mt-0.5">{word.rejectionReason}</p>
          </div>
        </div>
      ) : null}

      <div className="grid min-w-0 grid-cols-1 gap-6 @3xl:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 @3xl:col-span-2">
          <section className="rounded-lg border border-border bg-white p-5">
            <h2 className="font-heading text-sm font-semibold text-text">Meaning</h2>
            <dl className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-text-muted">English</dt>
                <dd className="mt-0.5 text-sm text-text">{word.meaningEnglish}</dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">Bangla</dt>
                <dd className="mt-0.5 font-bengali text-sm text-text">
                  {word.meaningBangla}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">Pronunciation (English)</dt>
                <dd className="mt-0.5 text-sm text-text">{word.pronunciationEnglish}</dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">Pronunciation (Bangla)</dt>
                <dd className="mt-0.5 flex items-center gap-2 font-bengali text-sm text-text">
                  <span>{word.pronunciationBangla}</span>
                  <BanglaPronunciationConvertButton
                    value={word.pronunciationBangla}
                    disabled={convertingBanglaField !== null}
                    onChange={(value) =>
                      void handleConvertBanglaField("pronunciationBn", value)
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-text-muted hover:text-primary"
                    aria-label="Regenerate Bangla pronunciation with AI"
                    title="Regenerate Bangla pronunciation with AI"
                    disabled={
                      isGenerating ||
                      isRegeneratingUsage ||
                      isRegeneratingBanglaPronunciation
                    }
                    onClick={() => void handleRegenerateBanglaPronunciation()}
                  >
                    {isRegeneratingBanglaPronunciation ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    )}
                  </Button>
                </dd>
                {pronunciationMessage ? (
                  <p role="status" className="mt-1 text-xs text-text-secondary">
                    {pronunciationMessage}
                  </p>
                ) : null}
                {pronunciationError ? (
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                    <p role="alert" className="text-xs text-error-text">
                      {pronunciationError}
                    </p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isRegeneratingBanglaPronunciation}
                      onClick={() =>
                        void handleRegenerateBanglaPronunciation()
                      }
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Retry
                    </Button>
                  </div>
                ) : null}
              </div>
              <div>
                <dt className="text-xs text-text-muted">Feminine form / pronunciation (English)</dt>
                <dd className="mt-0.5 text-sm text-text">{word.feminineEnglish}</dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">Feminine form / pronunciation (Bangla)</dt>
                <dd className="mt-0.5 flex items-center gap-1 font-bengali text-sm text-text">
                  <span>{word.feminineBangla}</span>
                  <BanglaPronunciationConvertButton
                    value={word.feminineBangla}
                    disabled={convertingBanglaField !== null}
                    onChange={(value) =>
                      void handleConvertBanglaField("feminineBn", value)
                    }
                  />
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-lg border border-border bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-sm font-semibold text-text">When to use</h2>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={
                  isGenerating ||
                  isRegeneratingUsage ||
                  isRegeneratingBanglaPronunciation
                }
                onClick={() => {
                  setUsageContextMode("with-context");
                  setUsageDialogOpen(true);
                }}
              >
                {isRegeneratingUsage ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : null}
                {isRegeneratingUsage ? "Regenerating…" : "Regenerate"}
              </Button>
            </div>
            {usageMessage ? (
              <p role="status" className="mt-2 text-xs text-text-secondary">
                {usageMessage}
              </p>
            ) : null}
            {usageError ? (
              <p role="alert" className="mt-2 text-xs text-error-text">
                {usageError}
              </p>
            ) : null}
            <p className="mt-2 text-sm text-text">{word.whenToUseEnglish || "—"}</p>
            <p className="mt-1 font-bengali text-sm text-text-secondary">
              {word.whenToUseBangla || "—"}
            </p>
          </section>

          <section className="@container rounded-lg border border-border bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
              <h2 className="flex items-center gap-1.5 font-heading text-sm font-semibold text-text">
                Source Arabic Entity
              </h2>
              <Link
                href={`/admin/arabic-entities/${word.entityId}`}
                className="text-xs font-medium text-primary hover:underline flex items-center gap-1"
              >
                View entity →
              </Link>
            </div>
            <div className="mt-3 flex flex-col gap-3 rounded-default border border-border bg-neutral-bg/40 p-3.5 @md:flex-row @md:items-center @md:justify-between">
              <p dir="rtl" lang="ar" className="min-w-0 font-arabic text-2xl leading-relaxed text-text">
                {word.arabicText || "Arabic text is unavailable."}
              </p>
              <p className="min-w-0 break-all text-xs text-text-muted">
                Entity ID: <span className="font-mono text-text-secondary">{word.entityId}</span>
              </p>
            </div>
            <p className="mt-3 text-xs text-text-secondary leading-relaxed">
              অডিও এই শব্দের সাথে সরাসরি যুক্ত নয়, বরং মূল <strong>Arabic Entity</strong>-র অংশ। এখানে আপলোড বা পরিবর্তন করলে সংযুক্ত Entity-র অডিও আপডেট হবে। (Audio belongs to the underlying Arabic Entity).
            </p>
            <div className="mt-4 border-t border-border pt-4">
              <EntityAudioPanel
                entityId={word.entityId}
                entityLabel={word.arabicText}
                canEdit={checkAudioPermission(role, word.status).canEdit}
                disabledReason={checkAudioPermission(role, word.status).disabledReason}
              />
            </div>
          </section>

          <WordSentencesSection
            sentences={linkedSentences}
            onUnlinkSentence={handleUnlinkSentence}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          

          <section className="rounded-lg border border-border bg-white p-5">
            <h2 className="font-heading text-sm font-semibold text-text">
              Review & publishing
            </h2>
            <p className="mt-1 text-xs text-text-muted">
              Signed in as {role === "ADMIN" ? "Admin" : "Content Manager"} — actions below reflect your role.
            </p>

            <div className="mt-4 flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-border/50 pb-3">
                <span className="text-xs text-text-muted">Current status</span>
                <ContentStatusBadge status={word.status} />
              </div>

              <div>
                <label htmlFor="word-status-select" className="block text-xs font-medium text-text-secondary mb-1.5">
                  Change status
                </label>
                <div className="flex items-center gap-2">
                  <select
                    id="word-status-select"
                    value={targetStatus}
                    onChange={(e) => setTargetStatus(e.target.value as ContentStatus)}
                    disabled={isUpdatingStatus}
                    className="h-9 flex-1 rounded-default border border-border-strong bg-white px-2.5 text-sm focus-visible:outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/10"
                  >
                    {allowedStatusOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={isUpdatingStatus || targetStatus === word.status}
                    onClick={() => {
                      if (targetStatus === "REJECTED") {
                        setRejectOpen(true);
                      } else {
                        void setStatus(targetStatus);
                      }
                    }}
                  >
                    {isUpdatingStatus ? "Saving…" : "Apply"}
                  </Button>
                </div>
              </div>
            </div>
          </section>

          <RelationshipPanel entity={initialEntity} showEntityNode={false} />

          <section className="rounded-lg border border-border bg-white p-5 text-xs text-text-muted">
            <h2 className="font-heading text-sm font-semibold text-text">Metadata</h2>
            <dl className="mt-3 flex flex-col gap-2">
              <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] items-start gap-3">
                <dt>Category</dt>
                <dd className="min-w-0 break-words text-right text-text-secondary">
                  {word.category}
                </dd>
              </div>
              {word.lessonName ? (
                <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] items-start gap-3">
                  <dt>Lesson</dt>
                  <dd className="min-w-0 break-words text-right text-text-secondary">
                    {word.lessonName}
                  </dd>
                </div>
              ) : null}
              <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] items-start gap-3">
                <dt>Created by</dt>
                <dd className="min-w-0 break-words text-right text-text-secondary">
                  {word.createdBy}
                </dd>
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] items-start gap-3">
                <dt>Last updated</dt>
                <dd className="min-w-0 text-right text-text-secondary">
                  {new Date(word.updatedAt).toLocaleDateString()}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      <Dialog
        open={usageDialogOpen}
        onOpenChange={(open) => {
          if (isRegeneratingUsage) return;
          if (open) setUsageContextMode("with-context");
          setUsageDialogOpen(open);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Regenerate “When to use”</DialogTitle>
            <DialogDescription>
              Choose what information AI should use to regenerate the usage explanation.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2" role="radiogroup" aria-label="Word context">
            <label className="flex cursor-pointer items-start gap-3 rounded-default border border-border p-3 hover:border-border-strong">
              <input
                type="radio"
                name="word-usage-context"
                value="with-context"
                checked={usageContextMode === "with-context"}
                onChange={() => setUsageContextMode("with-context")}
                className="mt-1 h-4 w-4 accent-primary"
              />
              <span>
                <span className="block text-sm font-medium text-text">With context</span>
                <span className="block text-xs text-text-secondary">
                  Include the meanings, pronunciations, and feminine forms.
                </span>
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-3 rounded-default border border-border p-3 hover:border-border-strong">
              <input
                type="radio"
                name="word-usage-context"
                value="without-context"
                checked={usageContextMode === "without-context"}
                onChange={() => setUsageContextMode("without-context")}
                className="mt-1 h-4 w-4 accent-primary"
              />
              <span>
                <span className="block text-sm font-medium text-text">Without context</span>
                <span className="block text-xs text-text-secondary">
                  Use only the Arabic word.
                </span>
              </span>
            </label>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setUsageDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={isRegeneratingUsage || isGenerating}
              onClick={() => {
                setUsageDialogOpen(false);
                void handleRegenerateUsage(usageContextMode);
              }}
            >
              Regenerate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ActionResultDialog
        open={Boolean(conversionResult)}
        onOpenChange={(open) => {
          if (!open) setConversionResult(null);
        }}
        title={conversionResult?.title}
        description={conversionResult?.description ?? ""}
      />

      {editOpen ? (
        <WordFormDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          initialWord={word}
          onSave={handleSave}
        />
      ) : null}
      <RejectionDialog
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        onSubmit={(reason) => void setStatus("REJECTED", reason)}
      />
    </div>
  );
}
