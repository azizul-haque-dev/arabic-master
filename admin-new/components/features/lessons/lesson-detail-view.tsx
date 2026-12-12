"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, XCircle, Copy, Plus, List } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ContentStatusBadge } from "@/components/shared/content-status-badge";
import { ContentActionBar } from "@/components/shared/content-action-bar";
import { RejectionDialog } from "@/components/shared/rejection-dialog";
import { LessonMetaDialog } from "@/components/features/lessons/lesson-meta-dialog";
import { LessonContentPanel } from "@/components/features/lessons/lesson-content-panel";
import { WordSentenceGenerateButton } from "@/components/features/lessons/word-sentence-generate-button";
import { WordSelector } from "@/components/features/lessons/word-selector";
import { SentenceSelector } from "@/components/features/conversations/sentence-selector";
import { ConversationSelector } from "@/components/features/lessons/conversation-selector";
import { ConversationMetaDialog } from "@/components/features/conversations/conversation-meta-dialog";
import { SmartWordDialog } from "@/components/features/lessons/smart-word-dialog";
import { SmartSentenceDialog } from "@/components/features/lessons/smart-sentence-dialog";
import { Button } from "@/components/ui/button";
import {
  addLessonItemAction,
  getLessonAction,
  removeLessonItemAction,
  reorderLessonItemsAction,
  updateLessonAction,
  updateLessonStatusAction,
} from "@/actions/content/lesson-actions";
import {
  createConversationAction,
  getConversationAction,
} from "@/actions/content/conversation-actions";
import type {
  ContentStatus,
  Conversation,
  ConversationMetaFormValues,
  ConversationTurn,
  Lesson,
  LessonContentItem,
  LessonContentType,
  LessonMetaFormValues,
} from "@/lib/types/content";
import type { SectionOption } from "@/lib/lessons/api";
import { useRole } from "@/lib/role-context";
import { refetchAfterSave } from "@/lib/content/refetch-after-save";

export function LessonDetailView({
  initialLesson,
  sectionOptions = [],
}: {
  initialLesson: Lesson;
  sectionOptions?: SectionOption[];
}) {
  const router = useRouter();
  const { role } = useRole();
  const [lesson, setLesson] = useState(initialLesson);
  const [editMetaOpen, setEditMetaOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [smartWordsOpen, setSmartWordsOpen] = useState(false);
  const [smartSentencesOpen, setSmartSentencesOpen] = useState(false);
  const [createConversationOpen, setCreateConversationOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const syncLesson = useCallback(async (savedLesson: Lesson) => {
    const refreshed = await refetchAfterSave(savedLesson, () =>
      getLessonAction(savedLesson.id),
    );
    setLesson(refreshed.data);
    if (refreshed.refreshError) {
      setActionError(`Saved, but the latest lesson data could not be loaded: ${refreshed.refreshError}`);
    }
  }, []);

  const refreshLessonAfterSentenceGeneration = useCallback(async () => {
    await syncLesson(lesson);
    router.refresh();
  }, [lesson, router, syncLesson]);

  const sectionTitle = lesson.section?.title ?? lesson.sectionTitle ?? "Section";
  const courseTitle = lesson.course?.title ?? lesson.courseTitle ?? "Course";

  async function handleSetStatus(status: ContentStatus, rejectionReason?: string) {
    if (isUpdatingStatus) return;
    setIsUpdatingStatus(true);
    setActionError(null);
    try {
      const res = await updateLessonStatusAction(lesson.id, status, rejectionReason);
      if (res.success) {
        await syncLesson({ ...lesson, ...res.data });
        router.refresh();
      } else {
        setActionError(res.error);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to update lesson status.");
    } finally {
      setIsUpdatingStatus(false);
    }
  }

  async function handleMetaSave(values: LessonMetaFormValues) {
    setActionError(null);
    const res = await updateLessonAction(lesson.id, {
      title: values.title,
      description: values.description,
    });
    if (!res.success) {
      if (res.fieldErrors && Object.keys(res.fieldErrors).length > 0) {
        const details = Object.entries(res.fieldErrors)
          .map(([field, errs]) => `${field}: ${errs.join(", ")}`)
          .join(" | ");
        throw new Error(details);
      }
      throw new Error(res.error);
    }
    await syncLesson({ ...lesson, ...res.data });
    router.refresh();
  }

  function itemsOfType(type: LessonContentType): LessonContentItem[] {
    return (lesson.items ?? [])
      .filter((i) => i.contentType === type)
      .sort((a, b) => a.order - b.order);
  }

  async function handleAddItem(type: LessonContentType, contentId: string) {
    setActionError(null);
    const res = await addLessonItemAction(lesson.id, {
      contentType: type,
      contentId,
    });
    if (!res.success) {
      setActionError(res.error);
      return;
    }
    await syncLesson(res.data);
    router.refresh();
  }

  async function attachConversationToLesson(conversation: Conversation) {
    setActionError(null);
    const result = await addLessonItemAction(lesson.id, {
      contentType: "CONVERSATION",
      contentId: conversation.id,
    });
    if (!result.success) {
      setActionError(
        `"${conversation.title}" was created, but could not be added to this lesson: ${result.error} You can add it from the conversation picker.`,
      );
      return;
    }
    await syncLesson(result.data);
    router.refresh();
  }

  async function handleCreateConversation(values: ConversationMetaFormValues) {
    setActionError(null);
    const result = await createConversationAction(values);
    if (!result.success) throw new Error(result.error);
    await attachConversationToLesson(result.data);
  }

  async function handleRemoveItem(itemId: string) {
    setActionError(null);
    const res = await removeLessonItemAction(lesson.id, itemId);
    if (!res.success) {
      setActionError(res.error);
      return;
    }
    await syncLesson(res.data);
    router.refresh();
  }

  async function handleReorderType(type: LessonContentType, reordered: LessonContentItem[]) {
    // Preserve orders of other types while applying new ordering
    const otherItems = (lesson.items ?? []).filter((i) => i.contentType !== type);
    const merged = [...otherItems, ...reordered];
    const ids = merged.map((i) => i.id);

    setActionError(null);
    const res = await reorderLessonItemsAction(lesson.id, ids);
    if (!res.success) {
      setActionError(res.error);
      return;
    }
    await syncLesson(res.data);
    router.refresh();
  }

  async function handleCopyItems(items: LessonContentItem[], locale: "bn" | "en") {
    setActionError(null);
    const data =
      locale === "bn"
        ? items.map((item) => ({
            ar: item.preview?.arabicText ?? "",
            bn: item.preview?.meaningBn ?? "",
            pronuntiation: item.preview?.pronunciationBn ?? "",
          }))
        : items.map((item) => ({
            ar: item.preview?.arabicText ?? "",
            en: item.preview?.meaningEn ?? "",
            pronuntiation: item.preview?.pronunciationEn ?? "",
          }));

    try {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    } catch (error) {
      setActionError(
        error instanceof Error
          ? `Unable to copy lesson content: ${error.message}`
          : "Unable to copy lesson content. Please check clipboard permissions and try again.",
      );
    }
  }

  const wordItems = useMemo(() => itemsOfType("WORD"), [lesson.items]);
  const sentenceItems = useMemo(() => itemsOfType("SENTENCE"), [lesson.items]);
  const conversationItems = useMemo(() => itemsOfType("CONVERSATION"), [lesson.items]);
  const maxItems = lesson.maxItemsRecommended ?? 10;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <nav
        className="flex items-center gap-1.5 text-xs text-[var(--color-text-muted)]"
        aria-label="Breadcrumb"
      >
        <Link href="/admin/lessons" className="hover:text-[var(--color-text)]">
          Lessons
        </Link>
        <ChevronRight className="h-3 w-3" aria-hidden="true" />
        <span className="text-[var(--color-text-secondary)]">{lesson.lessonKey}</span>
      </nav>

      {actionError ? (
        <div
          role="alert"
          className="flex items-center justify-between rounded-[var(--radius-default)] border border-[var(--color-error)]/20 bg-[var(--color-error-bg)] p-3.5 text-sm text-[var(--color-error-text)]"
        >
          <span>{actionError}</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setActionError(null)}
            className="text-xs"
          >
            Dismiss
          </Button>
        </div>
      ) : null}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-[var(--font-heading)] text-2xl font-bold text-[var(--color-text)]">
            {lesson.title}
          </h1>
          <p className="mt-1 max-w-xl text-sm text-[var(--color-text-secondary)]">
            {lesson.description || "No description provided."}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-xs text-[var(--color-text-muted)]">
              {lesson.lessonKey} · {courseTitle} → {sectionTitle}
            </span>
            <ContentStatusBadge status={lesson.status} />
          </div>
        </div>
        <Button variant="secondary" onClick={() => setEditMetaOpen(true)}>
          Edit details
        </Button>
      </div>

      {lesson.status === "REJECTED" && lesson.rejectionReason ? (
        <div className="flex gap-2.5 rounded-[var(--radius-default)] border border-[var(--color-error)]/20 bg-[var(--color-error-bg)] p-3.5 text-sm text-[var(--color-error-text)]">
          <XCircle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
          <div>
            <p className="font-medium">Reason for rejection</p>
            <p className="mt-0.5">{lesson.rejectionReason}</p>
          </div>
        </div>
      ) : null}

      <Tabs defaultValue="overview">
        <TabsList className="scrollbar-hide w-full flex-nowrap overflow-x-auto">
          <TabsTrigger value="overview" className="shrink-0 whitespace-nowrap">
            Overview
          </TabsTrigger>
          <TabsTrigger value="words" className="shrink-0 whitespace-nowrap">
            Words ({wordItems.length})
          </TabsTrigger>
          <TabsTrigger value="sentences" className="shrink-0 whitespace-nowrap">
            Sentences ({sentenceItems.length})
          </TabsTrigger>
          <TabsTrigger value="conversations" className="shrink-0 whitespace-nowrap">
            Conversations ({conversationItems.length})
          </TabsTrigger>
          <TabsTrigger value="settings" className="shrink-0 whitespace-nowrap">
            Settings
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <SummaryCard label="Words" count={wordItems.length} max={maxItems} />
            <SummaryCard label="Sentences" count={sentenceItems.length} max={maxItems} />
            <SummaryCard label="Conversations" count={conversationItems.length} max={maxItems} />
          </div>

          <section className="mt-6 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-white p-5">
            <h2 className="font-[var(--font-heading)] text-sm font-semibold text-[var(--color-text)]">
              Review & publishing
            </h2>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              Signed in as {role === "ADMIN" ? "Admin" : "Content Manager"} — actions below reflect your role.
            </p>
            <div className="mt-4">
              <ContentActionBar
                role={role}
                status={lesson.status}
                isStatusUpdating={isUpdatingStatus}
                onSaveDraft={
                  lesson.status === "DRAFT"
                    ? () => handleSetStatus("DRAFT")
                    : undefined
                }
                onSubmitForReview={
                  (lesson.items?.length ?? 0) > 0
                    ? () => handleSetStatus("IN_REVIEW")
                    : undefined
                }
                onApprove={() => handleSetStatus("APPROVED")}
                onReject={() => setRejectOpen(true)}
                onPublish={() => handleSetStatus("PUBLISHED")}
              />
              {(lesson.items?.length ?? 0) === 0 ? (
                <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                  Add at least one word, sentence, or conversation before submitting for review.
                </p>
              ) : null}
            </div>
          </section>
        </TabsContent>

        <TabsContent value="words">
          <LessonContentPanel
            items={wordItems}
            maxRecommended={maxItems}
            presentation="word-card"
            addLabel="Add word"
            pickerTitle="Add a word"
            pickerDescription="Search existing words to add to this lesson."
            renderPicker={(onPick) => (
              <WordSelector onSelect={(w) => onPick(w.id)} />
            )}
            renderPreview={(contentId, item) => {
              const preview = item.preview;
              return (
                <Link
                  href={`/admin/words/${contentId}`}
                  className="group block min-w-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2"
                >
                  <p
                    dir="rtl"
                    lang="ar"
                    className="break-words font-[var(--font-arabic)] text-xl font-semibold leading-relaxed text-[var(--color-text)] transition-colors group-hover:text-[var(--color-primary)] sm:text-2xl"
                  >
                    {preview?.arabicText || "Word"}
                  </p>
                  {preview?.meaningEn || preview?.meaningBn ? (
                    <div className="mt-1 flex min-w-0 flex-wrap gap-x-3 gap-y-1">
                      {preview.meaningEn ? (
                        <span
                          lang="en"
                          className="text-sm leading-6 text-[var(--color-text-secondary)]"
                        >
                          {preview.meaningEn}
                        </span>
                      ) : null}
                      {preview.meaningBn ? (
                        <span
                          lang="bn"
                          className="font-[var(--font-bengali)] text-sm leading-6 text-[var(--color-text-muted)]"
                        >
                          {preview.meaningBn}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </Link>
              );
            }}
            renderItemAction={(item) =>
              item.preview?.hasRelatedSentence === false ? (
                <WordSentenceGenerateButton
                  wordId={item.contentId}
                  onCompleted={refreshLessonAfterSentenceGeneration}
                />
              ) : null
            }
            onAdd={(id) => handleAddItem("WORD", id)}
            onRemove={handleRemoveItem}
            onReorder={(reordered) => handleReorderType("WORD", reordered)}
            reviewFilters
            filterParamPrefix="word"
            extraAction={
              <div className="flex flex-1 gap-2">
                <button
                  type="button"
                  onClick={() => setSmartWordsOpen(true)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-[var(--radius-default)] border border-[var(--color-primary)]/30 bg-[var(--color-primary-light)]/10 px-3.5 py-2.5 text-sm font-medium text-[var(--color-primary)] transition-colors hover:bg-[var(--color-primary-light)]/25"
                >
                  Smart AI add words
                </button>
                <LessonContentCopyAction
                  disabled={wordItems.length === 0}
                  onCopy={(locale) => handleCopyItems(wordItems, locale)}
                />
              </div>
            }
          />
        </TabsContent>

        <TabsContent value="sentences">
          <LessonContentPanel
            items={sentenceItems}
            maxRecommended={maxItems}
            addLabel="Add sentence"
            pickerTitle="Add a sentence"
            pickerDescription="Search existing sentences to add to this lesson."
            renderPicker={(onPick) => (
              <SentenceSelector onSelect={(s) => onPick(s.id)} />
            )}
            renderPreview={(contentId, item) => {
              const preview = item.preview;
              return (
                <Link
                  href={`/admin/sentences/${contentId}`}
                  className="flex items-center gap-3 hover:underline"
                >
                  <p
                    dir="rtl"
                    lang="ar"
                    className="font-[var(--font-arabic)] text-lg text-[var(--color-text)]"
                  >
                    {preview?.arabicText || "Sentence"}
                  </p>
                  <span className="text-sm text-[var(--color-text-secondary)]">
                    {preview?.meaningEn || preview?.meaningBn || ""}
                  </span>
                </Link>
              );
            }}
            onAdd={(id) => handleAddItem("SENTENCE", id)}
            onRemove={handleRemoveItem}
            onReorder={(reordered) => handleReorderType("SENTENCE", reordered)}
            reviewFilters
            filterParamPrefix="sentence"
            extraAction={
              <div className="flex flex-1 gap-2">
                <button
                  type="button"
                  onClick={() => setSmartSentencesOpen(true)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-[var(--radius-default)] border border-[var(--color-primary)]/30 bg-[var(--color-primary-light)]/10 px-3.5 py-2.5 text-sm font-medium text-[var(--color-primary)] transition-colors hover:bg-[var(--color-primary-light)]/25"
                >
                  Smart AI add sentences
                </button>
                <LessonContentCopyAction
                  disabled={sentenceItems.length === 0}
                  onCopy={(locale) => handleCopyItems(sentenceItems, locale)}
                />
              </div>
            }
          />
        </TabsContent>

        <TabsContent value="conversations">
          <LessonContentPanel
            items={conversationItems}
            maxRecommended={maxItems}
            addLabel="Add conversation"
            pickerTitle="Add a conversation"
            pickerDescription="Search existing conversations to add to this lesson."
            renderPicker={(onPick) => (
              <ConversationSelector onSelect={(c) => onPick(c.id)} />
            )}
            renderPreview={(contentId, item) => {
              const preview = item.preview;
              return (
                <div className="flex min-w-0 items-center justify-between gap-3">
                  <Link
                    href={`/admin/conversations/${contentId}`}
                    className="flex min-w-0 items-center gap-3 hover:underline"
                  >
                    <p className="truncate font-medium text-[var(--color-text)]">
                      {preview?.title || "Conversation"}
                    </p>
                    {preview?.key ? (
                      <span className="shrink-0 text-xs text-[var(--color-text-muted)]">
                        {preview.key}
                      </span>
                    ) : null}
                  </Link>
                  <ConversationSentenceLinks
                    conversationId={contentId}
                    conversationTitle={preview?.title || "Conversation"}
                  />
                </div>
              );
            }}
            onAdd={(id) => handleAddItem("CONVERSATION", id)}
            onRemove={handleRemoveItem}
            onReorder={(reordered) => handleReorderType("CONVERSATION", reordered)}
            extraAction={
              <Button
                type="button"
                variant="secondary"
                onClick={() => setCreateConversationOpen(true)}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create conversation
              </Button>
            }
          />
        </TabsContent>

        <TabsContent value="settings">
          <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-white p-5 text-xs text-[var(--color-text-muted)]">
            <h2 className="font-[var(--font-heading)] text-sm font-semibold text-[var(--color-text)]">
              Metadata
            </h2>
            <dl className="mt-3 flex flex-col gap-2">
              <div className="flex justify-between">
                <dt>Lesson ID</dt>
                <dd className="font-mono text-[var(--color-text-secondary)]">
                  {lesson.lessonKey}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>Section</dt>
                <dd className="text-[var(--color-text-secondary)]">
                  <Link
                    href={`/admin/sections/${lesson.sectionId}`}
                    className="hover:underline"
                  >
                    {sectionTitle}
                  </Link>
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>Course</dt>
                <dd className="text-[var(--color-text-secondary)]">
                  {lesson.courseId ? (
                    <Link
                      href={`/admin/courses/${lesson.courseId}`}
                      className="hover:underline"
                    >
                      {courseTitle}
                    </Link>
                  ) : (
                    courseTitle
                  )}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>Recommended max per type</dt>
                <dd className="text-[var(--color-text-secondary)]">{maxItems}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Created by</dt>
                <dd className="text-[var(--color-text-secondary)]">
                  {lesson.createdBy}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>Last updated</dt>
                <dd className="text-[var(--color-text-secondary)]">
                  {new Date(lesson.updatedAt).toLocaleDateString()}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>Created at</dt>
                <dd className="text-[var(--color-text-secondary)]">
                  {new Date(lesson.createdAt).toLocaleDateString()}
                </dd>
              </div>
            </dl>
          </section>
        </TabsContent>
      </Tabs>

      <LessonMetaDialog
        open={editMetaOpen}
        onOpenChange={setEditMetaOpen}
        initialLesson={lesson}
        sectionOptions={sectionOptions}
        onSave={handleMetaSave}
      />

      <ConversationMetaDialog
        open={createConversationOpen}
        onOpenChange={setCreateConversationOpen}
        onSave={handleCreateConversation}
        onImported={attachConversationToLesson}
        createLabel="Create & add to lesson"
      />

      <RejectionDialog
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        onSubmit={(reason) => handleSetStatus("REJECTED", reason)}
      />

      <SmartWordDialog
        open={smartWordsOpen}
        onOpenChange={setSmartWordsOpen}
        lessonId={lesson.id}
        onSuccess={(updated) => {
          void syncLesson(updated);
          router.refresh();
        }}
      />
      <SmartSentenceDialog
        open={smartSentencesOpen}
        onOpenChange={setSmartSentencesOpen}
        lessonId={lesson.id}
        onSuccess={(updated) => {
          void syncLesson(updated);
          router.refresh();
        }}
      />
    </div>
  );
}

function ConversationSentenceLinks({
  conversationId,
  conversationTitle,
}: {
  conversationId: string;
  conversationTitle: string;
}) {
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [turns, setTurns] = useState<ConversationTurn[]>([]);

  async function loadSentences() {
    setIsLoading(true);
    setError(null);
    try {
      const result = await getConversationAction(conversationId);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setTurns(result.data.turns);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load conversation sentences.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`View sentences in ${conversationTitle}`}
        title="View conversation sentences"
        disabled={isLoading}
        onClick={() => {
          setOpen(true);
          void loadSentences();
        }}
      >
        <List className="h-4 w-4" aria-hidden="true" />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sentences in {conversationTitle}</DialogTitle>
            <DialogDescription>
              Select a sentence to open its details.
            </DialogDescription>
          </DialogHeader>
          {isLoading ? (
            <p className="py-6 text-center text-sm text-[var(--color-text-muted)]">
              Loading sentences…
            </p>
          ) : error ? (
            <div className="flex flex-col gap-3">
              <p role="alert" className="text-sm text-[var(--color-error-text)]">
                {error}
              </p>
              <Button type="button" variant="secondary" onClick={() => void loadSentences()}>
                Try again
              </Button>
            </div>
          ) : turns.length > 0 ? (
            <ol className="flex max-h-80 flex-col gap-2 overflow-y-auto">
              {turns.map((turn) => (
                <li key={turn.id}>
                  <Link
                    href={`/admin/sentences/${turn.sentenceId}`}
                    className="block rounded-[var(--radius-default)] border border-[var(--color-border)] p-3 transition-colors hover:border-[var(--color-border-strong)] hover:bg-[var(--color-neutral-bg)]"
                  >
                    <span className="text-xs font-medium text-[var(--color-text-muted)]">
                      {turn.speaker}
                    </span>
                    <span
                      dir="rtl"
                      lang="ar"
                      className="mt-1 block font-[var(--font-arabic)] text-lg text-[var(--color-text)]"
                    >
                      {turn.sentence?.arabicText || turn.sentence?.sentenceKey || turn.sentenceId}
                    </span>
                    {turn.sentence?.meaningEnglish ? (
                      <span className="mt-1 block text-xs text-[var(--color-text-secondary)]">
                        {turn.sentence.meaningEnglish}
                      </span>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <p className="py-6 text-center text-sm text-[var(--color-text-muted)]">
              This conversation has no sentences yet.
            </p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function LessonContentCopyAction({
  disabled,
  onCopy,
}: {
  disabled: boolean;
  onCopy: (locale: "bn" | "en") => Promise<void>;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="flex items-center gap-1.5">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        <Copy className="h-4 w-4" aria-hidden="true" />
        Copy all
      </Button>
      {isOpen ? (
        <div role="group" aria-label="Choose copy language" className="flex gap-1">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setIsOpen(false);
              void onCopy("bn");
            }}
          >
            BN
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setIsOpen(false);
              void onCopy("en");
            }}
          >
            EN
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function SummaryCard({
  label,
  count,
  max,
}: {
  label: string;
  count: number;
  max: number;
}) {
  const isOver = count > max;
  return (
    <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-white p-4">
      <div className="flex items-baseline justify-between">
        <span className="text-xs text-[var(--color-text-muted)]">{label}</span>
        <span
          className={`font-[var(--font-heading)] text-2xl font-bold ${
            isOver ? "text-[var(--color-warning-text)]" : "text-[var(--color-text)]"
          }`}
        >
          {count}
        </span>
      </div>
      <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">
        Recommended max: {max}
      </p>
    </div>
  );
}