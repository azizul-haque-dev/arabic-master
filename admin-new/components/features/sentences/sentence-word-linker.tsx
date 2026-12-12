"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Link2,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DeleteConfirmationDialog } from "@/components/shared/delete-confirmation-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ContentSearch } from "@/components/shared/content-search";
import { generateWordAction, listWordsAction } from "@/actions/content/word-actions";
import {
  getSentenceAction,
  resyncSentenceWordsAction,
  updateSentenceAction,
} from "@/actions/content/sentence-actions";
import type { Sentence, SentenceLinkedWord, Word } from "@/lib/types/content";
import { cn } from "@/lib/utils";

function normalizeArabicToken(text: string): string {
  return text
    .replace(/[\u064B-\u0652]/g, "")
    .replace(/[،,.!؟?؛:"'()[\]{}«»\-–—]/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function extractSentenceTokens(arabicText: string): string[] {
  if (!arabicText) return [];
  return arabicText
    .replace(/[،,.!؟?؛:"'()[\]{}«»\-–—]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function findLinkedWordForToken(
  linkedWords: SentenceLinkedWord[],
  token: string,
  position: number,
): SentenceLinkedWord | undefined {
  const normalizedToken = normalizeArabicToken(token);
  if (!normalizedToken) return undefined;
  return linkedWords.find(
    (item) =>
      (item.arabicText &&
        normalizeArabicToken(item.arabicText) === normalizedToken) ||
      item.position === position,
  );
}

export function SentenceWordLinker({
  sentence,
  initialRelatedWord,
  onSentenceUpdated,
}: {
  sentence: Sentence;
  initialRelatedWord?: Word;
  onSentenceUpdated: (updated: Sentence) => void;
}) {
  const router = useRouter();
  const linkedWords = sentence.linkedWords ?? [];
  const sentenceTokens = extractSentenceTokens(sentence.arabicText);
  const hasUnlinkedTokens = sentenceTokens.some(
    (token, index) =>
      !findLinkedWordForToken(linkedWords, token, index + 1),
  );
  const autoResyncStartedFor = useRef<string | null>(null);
  const [relatedWordOverride, setRelatedWordOverride] = useState<Word | null | undefined>(
    undefined,
  );
  const [dialogOpen, setDialogOpen] = useState(false);
  const [manualMode, setManualMode] = useState<"existing" | "custom">("existing");
  const [wordSearch, setWordSearch] = useState("");
  const [words, setWords] = useState<Word[]>([]);
  const [isLoadingWords, setIsLoadingWords] = useState(false);
  const [selectedWordId, setSelectedWordId] = useState("");
  const [customWordText, setCustomWordText] = useState("");
  const [setAsPrimaryRelated, setSetAsPrimaryRelated] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [linkingTokenKey, setLinkingTokenKey] = useState<string | null>(null);
  const [removingWordId, setRemovingWordId] = useState<string | null>(null);
  const [wordToUnlink, setWordToUnlink] = useState<{ wordId: string; label: string } | null>(null);
  const [isResyncing, setIsResyncing] = useState(hasUnlinkedTokens);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const autoResyncAttemptedSentenceIds = useRef(new Set<string>());

  const relatedWord =
    relatedWordOverride === undefined
      ? initialRelatedWord
      : relatedWordOverride ?? undefined;

  useEffect(() => {
    if (!dialogOpen || manualMode !== "existing") return;
    let active = true;
    listWordsAction({
      page: 1,
      limit: 50,
      search: wordSearch.trim() || undefined,
    })
      .then((res) => {
        if (!active) return;
        if (res.success) {
          setWords(res.data.items);
        } else {
          setWords([]);
        }
      })
      .catch(() => {
        if (active) setWords([]);
      })
      .finally(() => {
        if (active) setIsLoadingWords(false);
      });

    return () => {
      active = false;
    };
  }, [dialogOpen, manualMode, wordSearch]);

<<<<<<< HEAD
  function findLinkedWordForToken(
    token: string,
    position: number,
  ): SentenceLinkedWord | undefined {
    const normalizedToken = normalizeArabicToken(token);
    if (!normalizedToken) return undefined;
    return linkedWords.find(
      (item) =>
        (item.arabicText &&
          normalizeArabicToken(item.arabicText) === normalizedToken) ||
        item.position === position,
    );
  }

  const hasUnlinkedSentenceToken = sentenceTokens.some(
    (token, index) => !findLinkedWordForToken(token, index + 1),
  );

=======
>>>>>>> 78c449e8b5690cacda6994da497356066db65cf1
  const linkedWordIdsInSentence = new Set(
    sentenceTokens
      .map((token, index) =>
        findLinkedWordForToken(linkedWords, token, index + 1)?.wordId,
      )
      .filter((wordId): wordId is string => wordId !== undefined),
  );
  const additionalLinkedWords = linkedWords.filter(
    (item) => !linkedWordIdsInSentence.has(item.wordId),
  );

  const pollSentenceForNewWordMeaning = useCallback(() => {
    let attempts = 0;
    const interval = setInterval(async () => {
      attempts += 1;
      try {
        const fresh = await getSentenceAction(sentence.id);
        if (fresh.success && fresh.data) {
          const freshLinkedWords = fresh.data.linkedWords ?? [];
          const freshArabicText = fresh.data.arabicText || sentence.arabicText;
          const freshTokens = extractSentenceTokens(freshArabicText);
          const allSentenceTokensLinked =
            freshTokens.length > 0 &&
            freshTokens.every((token, index) =>
              findLinkedWordForToken(freshLinkedWords, token, index + 1),
            );
          const allWordsHaveMeaning = freshLinkedWords.every(
            (w) => Boolean(w.meaningEnglish?.trim()) || Boolean(w.meaningBangla?.trim()),
          );
          onSentenceUpdated({
            ...fresh.data,
            arabicText: freshArabicText,
          });
          if (
            (allSentenceTokensLinked && allWordsHaveMeaning) ||
            attempts >= 10
          ) {
            clearInterval(interval);
            if (allSentenceTokensLinked && allWordsHaveMeaning) {
              setMessage("Word linked and AI meaning generated!");
            }
            router.refresh();
          }
        }
      } catch {
        if (attempts >= 10) {
          clearInterval(interval);
        }
      }
    }, 2000);
  }, [onSentenceUpdated, router, sentence.arabicText, sentence.id]);
<<<<<<< HEAD
=======

  useEffect(() => {
    if (!hasUnlinkedTokens || autoResyncStartedFor.current === sentence.id) {
      return;
    }

    autoResyncStartedFor.current = sentence.id;
    let active = true;

    void resyncSentenceWordsAction(sentence.id)
      .then((result) => {
        if (!active) return;
        if (!result.success) {
          setError(result.error);
          return;
        }
        setMessage("Auto word-link resync queued in background.");
        pollSentenceForNewWordMeaning();
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(
          cause instanceof Error
            ? cause.message
            : "Unable to queue word-link resync.",
        );
      })
      .finally(() => {
        if (active) setIsResyncing(false);
      });

    return () => {
      active = false;
    };
  }, [
    hasUnlinkedTokens,
    pollSentenceForNewWordMeaning,
    sentence.id,
  ]);
>>>>>>> 78c449e8b5690cacda6994da497356066db65cf1

  async function handleLinkSentenceToken(token: string, position: number) {
    const tokenKey = `${position}:${token}`;
    if (linkingTokenKey || isSaving) return;
    setLinkingTokenKey(tokenKey);
    setError(null);
    setMessage(null);

    try {
      const wordRes = await generateWordAction(token);
      if (!wordRes.success) {
        setError(wordRes.error);
        return;
      }

      const resolvedWord = wordRes.data;
      const isNewlyCreatedByAi =
        !resolvedWord.meaningEnglish?.trim() && !resolvedWord.meaningBangla?.trim();

      const existingLinks = linkedWords.map((item, idx) => ({
        wordId: item.wordId,
        position: item.position ?? idx + 1,
      }));
      const alreadyLinked = existingLinks.some((w) => w.wordId === resolvedWord.id);
      const nextWords = alreadyLinked
        ? existingLinks
        : [...existingLinks, { wordId: resolvedWord.id, position }];

      const updateRes = await updateSentenceAction(sentence.id, {
        words: nextWords,
      });

      if (!updateRes.success) {
        setError(updateRes.error);
        return;
      }

      onSentenceUpdated({
        ...updateRes.data,
        arabicText: updateRes.data.arabicText || sentence.arabicText,
      });

      if (isNewlyCreatedByAi) {
        setMessage(
          `"${token}" was not in vocabulary — created with AI and linked! Generating meaning…`,
        );
        pollSentenceForNewWordMeaning();
      } else {
        setMessage(`"${token}" linked successfully.`);
      }
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to link word.");
    } finally {
      setLinkingTokenKey(null);
    }
  }

  async function handleManualSubmit() {
    if (isSaving) return;
    setIsSaving(true);
    setError(null);
    setMessage(null);

    try {
      let targetWordId = selectedWordId;
      let isNewlyCreatedByAi = false;

      if (manualMode === "custom") {
        const trimmed = customWordText.trim();
        if (!trimmed) {
          setError("Please enter a word to create and link.");
          setIsSaving(false);
          return;
        }
        const wordRes = await generateWordAction(trimmed);
        if (!wordRes.success) {
          setError(wordRes.error);
          setIsSaving(false);
          return;
        }
        targetWordId = wordRes.data.id;
        isNewlyCreatedByAi =
          !wordRes.data.meaningEnglish?.trim() && !wordRes.data.meaningBangla?.trim();
        if (setAsPrimaryRelated) {
          setRelatedWordOverride(wordRes.data);
        }
      } else {
        if (!targetWordId) {
          setError("Please select a word to link.");
          setIsSaving(false);
          return;
        }
        if (setAsPrimaryRelated) {
          const picked = words.find((w) => w.id === targetWordId);
          if (picked) setRelatedWordOverride(picked);
        }
      }

      const existingLinks = linkedWords.map((item, idx) => ({
        wordId: item.wordId,
        position: item.position ?? idx + 1,
      }));
      const alreadyLinked = existingLinks.some((w) => w.wordId === targetWordId);
      const nextWords = alreadyLinked
        ? existingLinks
        : [
            ...existingLinks,
            { wordId: targetWordId, position: existingLinks.length + 1 },
          ];

      const res = await updateSentenceAction(sentence.id, {
        words: nextWords,
        ...(setAsPrimaryRelated ? { relatedWordId: targetWordId } : {}),
      });

      if (!res.success) {
        setError(res.error);
        return;
      }

      onSentenceUpdated({
        ...res.data,
        arabicText: res.data.arabicText || sentence.arabicText,
      });
      setSelectedWordId("");
      setCustomWordText("");
      setSetAsPrimaryRelated(false);
      setDialogOpen(false);

      if (isNewlyCreatedByAi) {
        setMessage("Word created with AI and linked! Generating meaning…");
        pollSentenceForNewWordMeaning();
      } else {
        setMessage("Word linked successfully.");
      }
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to link word.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleUnlinkWord(wordIdToRemove: string) {
    if (isSaving || Boolean(linkingTokenKey) || Boolean(removingWordId)) return;
    setRemovingWordId(wordIdToRemove);
    setIsSaving(true);
    setError(null);
    setMessage(null);

    try {
      const nextWords = linkedWords
        .filter((item) => item.wordId !== wordIdToRemove)
        .map((item, idx) => ({
          wordId: item.wordId,
          position: item.position ?? idx + 1,
        }));

      const res = await updateSentenceAction(sentence.id, {
        words: nextWords,
        ...(sentence.relatedWordId === wordIdToRemove
          ? { relatedWordId: null }
          : {}),
      });

      if (!res.success) {
        setError(res.error);
        return;
      }

      onSentenceUpdated({
        ...res.data,
        arabicText: res.data.arabicText || sentence.arabicText,
        linkedWords: res.data.linkedWords,
      });
      if (sentence.relatedWordId === wordIdToRemove) {
        setRelatedWordOverride(null);
      }
      setMessage("Word removed from sentence.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to remove word.");
    } finally {
      setRemovingWordId(null);
      setIsSaving(false);
    }
  }

  const handleResyncWords = useCallback(async () => {
    if (isResyncing) return;
    autoResyncAttemptedSentenceIds.current.add(sentence.id);
    setIsResyncing(true);
    setError(null);
    setMessage(null);
    try {
      const result = await resyncSentenceWordsAction(sentence.id);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setMessage("Auto word-link resync queued in background.");
      pollSentenceForNewWordMeaning();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to queue word-link resync.",
      );
    } finally {
      setIsResyncing(false);
    }
  }, [isResyncing, pollSentenceForNewWordMeaning, sentence.id]);

  useEffect(() => {
    if (autoResyncAttemptedSentenceIds.current.has(sentence.id)) return;
    if (!hasUnlinkedSentenceToken) {
      autoResyncAttemptedSentenceIds.current.add(sentence.id);
      return;
    }

    let active = true;
    queueMicrotask(() => {
      if (!active || autoResyncAttemptedSentenceIds.current.has(sentence.id)) {
        return;
      }
      autoResyncAttemptedSentenceIds.current.add(sentence.id);
      void handleResyncWords();
    });

    return () => {
      active = false;
    };
  }, [handleResyncWords, hasUnlinkedSentenceToken, sentence.id]);

  return (
    <section className="rounded-lg border border-border bg-white p-4 shadow-md">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-1.5 font-heading text-sm font-semibold text-text">
          <Link2 className="h-4 w-4 text-primary" aria-hidden="true" />
          Word linking ({linkedWords.length} linked)
        </h2>
        <div className="flex shrink-0 items-center">
          <Button
            variant="ghost"
            size="sm"
            disabled={isResyncing}
            onClick={() => void handleResyncWords()}
            title="Automatically create and link all words from the sentence"
            className="px-2 text-primary-dark hover:bg-primary-light/15"
          >
            {isResyncing ? "Linking all…" : "Link all"}
          </Button>
        </div>
      </div>
      <Button
        variant="primary"
        size="sm"
        onClick={() => {
          setError(null);
          setIsLoadingWords(true);
          setDialogOpen(true);
        }}
        className="mt-3 w-full"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        Add manually
      </Button>

      {message ? (
        <p
          role="status"
          className="mt-2 rounded-default bg-primary-light/10 px-2.5 py-1.5 text-xs text-text-secondary"
        >
          {message}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-2 text-xs text-error-text">
          {error}
        </p>
      ) : null}

      {relatedWord ? (
        <div className="mt-3">
          <p className="mb-1 text-[11px] font-medium text-text-muted">
            Primary related word
          </p>
          <Link
            href={`/admin/words/${encodeURIComponent(relatedWord.id)}`}
            className="flex items-center justify-between rounded-default border border-primary/30 bg-primary-light/10 px-3 py-2 shadow-md transition-[border-color,box-shadow] hover:border-primary/50 hover:shadow-lg"
          >
            <div>
              <p dir="rtl" lang="ar" className="font-arabic text-base text-text">
                {relatedWord.arabicText}
              </p>
              <p className="text-xs text-text-muted">{relatedWord.meaningEnglish}</p>
            </div>
          </Link>
        </div>
      ) : null}

      {/* Section 1: Sentence words split by space */}
      {sentenceTokens.length > 0 ? (
        <div className="mt-3">
          <p className="mb-1.5 text-xs font-medium text-text-muted">
            Words in this sentence ({sentenceTokens.length})
          </p>
          <ul className="flex flex-col gap-2">
            {sentenceTokens.map((token, idx) => {
              const position = idx + 1;
              const tokenKey = `${position}:${token}`;
              const linked = findLinkedWordForToken(
                linkedWords,
                token,
                position,
              );
              const isThisLinking = linkingTokenKey === tokenKey;
              const isThisRemoving = Boolean(linked && removingWordId === linked.wordId);

              return (
                <li
                  key={tokenKey}
                  className={cn(
                    "grid grid-cols-[minmax(0,1fr)_2.75rem] items-center gap-2 rounded-default border px-3 py-2 shadow-md transition-[border-color,box-shadow]",
                    linked
                      ? "border-primary-light/25 bg-primary-light/10 hover:border-primary-light/40 hover:shadow-lg"
                      : "border-border bg-white hover:border-border-strong hover:shadow-lg",
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-medium",
                        linked
                          ? "bg-primary-light text-primary-dark"
                          : "bg-neutral-bg text-text-secondary",
                      )}
                    >
                      {position}
                    </span>
                    {linked ? (
                      <Link
                        href={`/admin/words/${encodeURIComponent(linked.wordId)}`}
                        className="flex min-w-0 flex-1 items-start gap-2 hover:text-primary"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              dir="rtl"
                              lang="ar"
                              className="shrink-0 whitespace-nowrap font-arabic text-lg text-text"
                            >
                              {token}
                            </span>
                            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-primary-light/20 bg-primary-light/10 px-2 py-0.5 text-[10px] font-semibold text-primary-light">
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              Linked
                            </span>
                          </div>
                          <p className="truncate text-xs text-text-muted">
                            {linked.meaningEnglish ||
                              linked.meaningBangla ||
                              "Generating meaning with AI…"}
                          </p>
                        </div>
                      </Link>
                    ) : (
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span
                          dir="rtl"
                          lang="ar"
                          className="shrink-0 whitespace-nowrap font-arabic text-lg text-text"
                        >
                          {token}
                        </span>
                        <span className="shrink-0 whitespace-nowrap rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-[10px] text-primary-dark">
                          Not linked
                        </span>
                      </div>
                    )}
                  </div>

                  {linked ? (
                    <div className="flex h-11 items-center justify-end border-l border-border pl-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={isSaving || Boolean(linkingTokenKey)}
                        aria-label={`Remove ${token}`}
                        onClick={() =>
                          setWordToUnlink({ wordId: linked.wordId, label: token })
                        }
                        title={isThisRemoving ? "Removing word" : "Remove linked word"}
                        className="h-10 w-10 shrink-0 rounded-md text-error-text hover:border hover:border-error/20 hover:bg-error-bg"
                      >
                        {isThisRemoving ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        )}
                      </Button>
                    </div>
                  ) : (
                    <div className="flex h-11 items-center justify-end border-l border-border pl-2">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-10 w-10 shrink-0 rounded-md border-primary/30 bg-primary-light/10 text-primary-dark hover:border-primary/50 hover:bg-primary-light/20"
                        disabled={Boolean(linkingTokenKey) || isSaving}
                        onClick={() => void handleLinkSentenceToken(token, position)}
                        aria-label={isThisLinking ? `Linking ${token}` : `Link ${token}`}
                        title={isThisLinking ? "Linking word" : "Link word"}
                      >
                        {isThisLinking ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Link2 className="h-4 w-4" aria-hidden="true" />
                        )}
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {sentenceTokens.length === 0 && linkedWords.length === 0 ? (
        <p className="mt-3 text-xs text-text-muted">
          No Arabic words found in this sentence. Use{" "}
          <strong>Add manually</strong> to link a word.
        </p>
      ) : null}

      {additionalLinkedWords.length > 0 ? (
        <div className="mt-4 border-t border-border pt-3">
          <p className="mb-1.5 text-xs font-medium text-text-muted">
            Additional linked words ({additionalLinkedWords.length})
          </p>
          <ul className="flex flex-col gap-2">
            {additionalLinkedWords.map((item) => {
              const isThisRemoving = removingWordId === item.wordId;
              return (
                <li
                  key={item.id}
                  className="grid grid-cols-[minmax(0,1fr)_2.75rem] items-center gap-2 rounded-default border border-border bg-white px-3 py-2 shadow-md transition-[border-color,box-shadow] hover:border-border-strong hover:shadow-lg"
                >
                  <Link
                    href={`/admin/words/${encodeURIComponent(item.wordId)}`}
                    className="flex min-w-0 items-start gap-2 hover:text-primary"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-1.5">
                        <p
                          dir="rtl"
                          lang="ar"
                          className="shrink-0 whitespace-nowrap font-arabic text-base text-text"
                        >
                          {item.arabicText || item.wordKey}
                        </p>
                        {item.wordKey ? (
                          <span className="whitespace-nowrap text-[11px] text-text-muted">
                            ({item.wordKey})
                          </span>
                        ) : null}
                      </div>
                      <p className="truncate text-xs text-text-muted">
                        {item.meaningEnglish ||
                          item.meaningBangla ||
                          "Generating meaning with AI…"}
                      </p>
                    </div>
                  </Link>
                  <div className="flex h-11 items-center justify-end border-l border-border pl-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={isSaving || Boolean(linkingTokenKey)}
                      aria-label={`Remove ${item.arabicText || item.wordKey}`}
                      onClick={() =>
                        setWordToUnlink({
                          wordId: item.wordId,
                          label: item.arabicText || item.wordKey,
                        })
                      }
                      title={isThisRemoving ? "Removing word" : "Remove linked word"}
                      className="h-10 w-10 shrink-0 rounded-md text-error-text hover:border hover:border-error/20 hover:bg-error-bg"
                    >
                      {isThisRemoving ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      )}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {/* Manual Add / Link Dialog */}
      <Dialog open={dialogOpen} onOpenChange={(open) => !isSaving && setDialogOpen(open)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Manually link word to {sentence.sentenceType === "SHORT" ? "short sentence" : "sentence"}
            </DialogTitle>
            <DialogDescription>
              Select an existing vocabulary word or type any word to create with AI and link to {sentence.sentenceKey}.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-2 rounded-default bg-neutral-bg p-1">
              <button
                type="button"
                onClick={() => {
                  setManualMode("existing");
                  setIsLoadingWords(true);
                  setError(null);
                }}
                className={cn(
                  "rounded-md py-1.5 text-xs font-medium transition-colors",
                  manualMode === "existing"
                    ? "bg-white text-text shadow-sm"
                    : "text-text-muted hover:text-text",
                )}
              >
                Select existing word
              </button>
              <button
                type="button"
                onClick={() => {
                  setManualMode("custom");
                  setError(null);
                }}
                className={cn(
                  "rounded-md py-1.5 text-xs font-medium transition-colors",
                  manualMode === "custom"
                    ? "bg-white text-text shadow-sm"
                    : "text-text-muted hover:text-text",
                )}
              >
                Type / Create new word
              </button>
            </div>

            {manualMode === "existing" ? (
              <>
                <div>
                  <Label htmlFor="link-word-search">Search words</Label>
                  <ContentSearch
                    value={wordSearch}
                    onChange={setWordSearch}
                    placeholder="Search by Arabic, English, or Bangla meaning..."
                  />
                </div>

                <div>
                  <Label htmlFor="link-word-select">Select word</Label>
                  <select
                    id="link-word-select"
                    value={selectedWordId}
                    disabled={isLoadingWords}
                    onChange={(event) => setSelectedWordId(event.target.value)}
                    className="h-11 w-full rounded-default border border-border-strong bg-white px-3 text-sm text-text focus-visible:outline-none focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/10"
                  >
                    <option value="">
                      {isLoadingWords ? "Loading words…" : "Choose a word"}
                    </option>
                    {words.map((word) => (
                      <option key={word.id} value={word.id}>
                        {word.arabicText} — {word.meaningEnglish} ({word.wordKey})
                      </option>
                    ))}
                  </select>
                </div>
              </>
            ) : (
              <div>
                <Label htmlFor="custom-word-input">
                  Word (Arabic, English, or Bangla)
                </Label>
                <Input
                  id="custom-word-input"
                  value={customWordText}
                  onChange={(event) => setCustomWordText(event.target.value)}
                  placeholder="e.g. أهتم or care"
                />
                <p className="mt-1 text-xs text-text-muted">
                  If this word already exists, it will be linked directly. Otherwise, AI will translate/create it and link it.
                </p>
              </div>
            )}

            <label className="flex cursor-pointer items-center gap-2 text-xs text-text-secondary">
              <input
                type="checkbox"
                checked={setAsPrimaryRelated}
                onChange={(event) => setSetAsPrimaryRelated(event.target.checked)}
                className="h-4 w-4 rounded border-border-strong text-primary focus:ring-primary"
              />
              Also set as the primary related word for this sentence
            </label>

            {error ? (
              <p role="alert" className="text-sm text-error-text">
                {error}
              </p>
            ) : null}

            <div className="flex justify-end gap-2 pt-1">
              <Button
                variant="ghost"
                disabled={isSaving}
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                disabled={
                  isSaving ||
                  (manualMode === "existing" ? !selectedWordId : !customWordText.trim())
                }
                onClick={() => void handleManualSubmit()}
              >
                <Link2 className="h-4 w-4" aria-hidden="true" />
                {isSaving
                  ? "Linking…"
                  : manualMode === "custom"
                    ? "Create & Link"
                    : "Link word"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <DeleteConfirmationDialog
        open={Boolean(wordToUnlink)}
        onOpenChange={(open) => {
          if (!open) setWordToUnlink(null);
        }}
        title="Remove linked word?"
        description={`This will unlink "${wordToUnlink?.label ?? "this word"}" from the sentence. The word itself will not be deleted.`}
        confirmLabel="Remove link"
        onConfirm={() => {
          if (wordToUnlink) void handleUnlinkWord(wordToUnlink.wordId);
          setWordToUnlink(null);
        }}
      />
    </section>
  );
}
