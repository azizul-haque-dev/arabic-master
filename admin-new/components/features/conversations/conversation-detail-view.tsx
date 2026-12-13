"use client";

import { ConversationMetaDialog } from "@/components/features/conversations/conversation-meta-dialog";
import { ConversationTurnBuilder } from "@/components/features/conversations/conversation-turn-builder";
import { ContentActionBar } from "@/components/shared/content-action-bar";
import { ContentStatusBadge } from "@/components/shared/content-status-badge";
import { RejectionDialog } from "@/components/shared/rejection-dialog";
import { AudioPreviewButton } from "@/components/shared/audio-preview-button";
import { Button } from "@/components/ui/button";
import { generateEntityAudio } from "@/lib/audio/audio-client";
import { useRole } from "@/lib/role-context";
import type {
  ContentStatus,
  Conversation,
  ConversationMetaFormValues,
  ConversationTurn,
} from "@/lib/types/content";
import {
  ChevronRight,
  Eye,
  ExternalLink,
  Loader2,
  Pencil,
  RefreshCw,
  Volume2,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  getConversationAction,
  replaceConversationTurnsAction,
  updateConversationAction,
  updateConversationStatusAction,
} from "@/actions/content/conversation-actions";
import { refetchAfterSave } from "@/lib/content/refetch-after-save";

export function ConversationDetailView({
  initialConversation,
}: {
  initialConversation: Conversation;
}) {
  const router = useRouter();
  const { role } = useRole();
  const [conversation, setConversation] = useState(initialConversation);
  const [editMetaOpen, setEditMetaOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [turnsChanged, setTurnsChanged] = useState(false);
  const [isSavingTurns, setIsSavingTurns] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [regeneratingTurnOrder, setRegeneratingTurnOrder] = useState<number | null>(null);
  const [audioRegenerationMessage, setAudioRegenerationMessage] = useState<string | null>(null);

  async function setStatus(status: ContentStatus, rejectionReason?: string) {
    setActionError(null);
    setIsUpdatingStatus(true);
    try {
      const result = await updateConversationStatusAction(
        conversation.id,
        status,
        rejectionReason,
      );
      if (!result.success) {
        setActionError(result.error);
        return;
      }
      const saved = {
        ...conversation,
        status: result.data.status,
        rejectionReason: result.data.rejectionReason ?? undefined,
      };
      const refreshed = await refetchAfterSave(saved, () =>
        getConversationAction(conversation.id),
      );
      setConversation(
        turnsChanged
          ? { ...refreshed.data, turns: conversation.turns }
          : refreshed.data,
      );
      if (refreshed.refreshError) {
        setActionError(`Status saved, but the latest conversation could not be loaded: ${refreshed.refreshError}`);
      }
      router.refresh();
    } finally {
      setIsUpdatingStatus(false);
    }
  }

  async function handleMetaSave(values: ConversationMetaFormValues) {
    setActionError(null);
    const result = await updateConversationAction(conversation.id, values);
    if (!result.success) throw new Error(result.error);
    const refreshed = await refetchAfterSave(
      { ...conversation, ...values },
      () => getConversationAction(conversation.id),
    );
    setConversation(
      turnsChanged
        ? { ...refreshed.data, turns: conversation.turns }
        : refreshed.data,
    );
    if (refreshed.refreshError) {
      setActionError(`Details saved, but the latest conversation could not be loaded: ${refreshed.refreshError}`);
    }
    router.refresh();
  }

  function handleTurnsChange(turns: ConversationTurn[]) {
    setConversation((prev) => ({ ...prev, turns }));
    setTurnsChanged(true);
  }

  async function handleSaveTurns() {
    if (isSavingTurns || !turnsChanged) return;
    setActionError(null);
    setIsSavingTurns(true);
    try {
      const result = await replaceConversationTurnsAction(
        conversation.id,
        conversation.turns.map(({ speaker, sentenceId, voiceRole }) => ({
          speaker,
          sentenceId,
          voiceRole,
        })),
      );
      if (!result.success) {
        setActionError(result.error);
        return;
      }
      const refreshed = await refetchAfterSave(result.data, () =>
        getConversationAction(conversation.id),
      );
      setConversation(refreshed.data);
      setTurnsChanged(false);
      if (refreshed.refreshError) {
        setActionError(`Turns saved, but the latest conversation could not be loaded: ${refreshed.refreshError}`);
      }
      router.refresh();
    } finally {
      setIsSavingTurns(false);
    }
  }

  async function handleRegeneratePersonBAudio(turn: ConversationTurn) {
    const entityId = turn.sentence?.entityId;
    if (!entityId || regeneratingTurnOrder !== null || turnsChanged) return;

    setActionError(null);
    setAudioRegenerationMessage(null);
    setRegeneratingTurnOrder(turn.order);
    try {
      const audio = await generateEntityAudio(entityId, {
        variant: "PERSON_B",
        regenerate: true,
      });
      setConversation((current) => ({
        ...current,
        turns: current.turns.map((currentTurn) =>
          currentTurn.voiceRole === "B" &&
          currentTurn.sentence?.entityId === entityId
            ? {
                ...currentTurn,
                audioUrl: audio.playbackUrl,
                audioVariant: "PERSON_B",
              }
            : currentTurn,
        ),
      }));
      setAudioRegenerationMessage(
        `Generated Person B audio for turn ${turn.order} with ElevenLabs Voice ID B.`,
      );
    } catch (cause) {
      setActionError(
        cause instanceof Error
          ? cause.message
          : "Unable to generate Person B audio.",
      );
    } finally {
      setRegeneratingTurnOrder(null);
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <nav
        className="flex items-center gap-1.5 text-xs text-[var(--color-text-muted)]"
        aria-label="Breadcrumb"
      >
        <Link href="/admin/conversations" className="hover:text-[var(--color-text)]">
          Conversations
        </Link>
        <ChevronRight className="h-3 w-3" aria-hidden="true" />
        <span className="text-[var(--color-text-secondary)]">
          {conversation.conversationKey}
        </span>
      </nav>

      {actionError ? (
        <div
          role="alert"
          className="rounded-[var(--radius-default)] border border-[var(--color-error)]/20 bg-[var(--color-error-bg)] p-3.5 text-sm text-[var(--color-error-text)]"
        >
          {actionError}
        </div>
      ) : null}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-[var(--font-heading)] text-2xl font-bold text-[var(--color-text)]">
            {conversation.title}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-xs text-[var(--color-text-muted)]">
              {conversation.conversationKey} · {conversation.topic}
            </span>
            <ContentStatusBadge status={conversation.status} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={() => setPreviewOpen((v) => !v)}>
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            {previewOpen ? "Hide preview" : "Preview"}
          </Button>
          <Button variant="secondary" onClick={() => setEditMetaOpen(true)}>
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit details
          </Button>
        </div>
      </div>

      {conversation.status === "REJECTED" && conversation.rejectionReason ? (
        <div className="flex gap-2.5 rounded-[var(--radius-default)] border border-[var(--color-error)]/20 bg-[var(--color-error-bg)] p-3.5 text-sm text-[var(--color-error-text)]">
          <XCircle
            className="mt-0.5 h-4 w-4 flex-shrink-0"
            aria-hidden="true"
          />
          <div>
            <p className="font-medium">Reason for rejection</p>
            <p className="mt-0.5">{conversation.rejectionReason}</p>
          </div>
        </div>
      ) : null}

      {previewOpen ? (
        <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-background)] p-5">
          <h2 className="font-[var(--font-heading)] text-sm font-semibold text-[var(--color-text)]">
            Learner preview
          </h2>
          {audioRegenerationMessage ? (
            <p role="status" className="mt-2 text-xs text-[var(--color-text-secondary)]">
              {audioRegenerationMessage}
            </p>
          ) : null}
          <div className="mt-4 flex max-w-full flex-col gap-3 sm:max-w-[480px]">
            {conversation.turns.map((turn) => {
              const sentence = turn.sentence;
              if (!sentence) return null;
              return (
                <div
                  key={turn.id}
                  className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-white p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[var(--color-secondary)]">
                      {turn.speaker}
                    </p>
                    <div className="flex items-center gap-1">
                      <AudioPreviewButton
                        key={`${turn.id}:${turn.audioUrl ?? ""}`}
                        audioUrl={turn.audioUrl}
                        label={`${turn.speaker} turn ${turn.order}`}
                      />
                      {!turn.audioUrl && turn.voiceRole === "B" ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled
                          aria-label={`No audio available for ${turn.speaker} turn ${turn.order}`}
                          title="No audio available"
                        >
                          <Volume2 className="h-4 w-4 text-text-muted" aria-hidden="true" />
                        </Button>
                      ) : null}
                      {turn.voiceRole === "B" &&
                      turn.audioVariant !== "PERSON_B" ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={
                            !sentence.entityId ||
                            regeneratingTurnOrder !== null ||
                            turnsChanged
                          }
                          aria-label={`Generate Person B audio for ${turn.speaker} turn ${turn.order}`}
                          title="Generate audio with ElevenLabs Voice ID B"
                          aria-busy={regeneratingTurnOrder === turn.order}
                          onClick={() => void handleRegeneratePersonBAudio(turn)}
                        >
                          {regeneratingTurnOrder === turn.order ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <RefreshCw className="h-4 w-4" aria-hidden="true" />
                          )}
                        </Button>
                      ) : null}
                      <Link
                        href={`/admin/sentences/${turn.sentenceId}`}
                        aria-label={`View sentence details${sentence.sentenceKey ? ` for ${sentence.sentenceKey}` : ""}`}
                        title="View sentence details"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-neutral-bg)] hover:text-[var(--color-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2"
                      >
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                  <p
                    dir="rtl"
                    lang="ar"
                    className="mt-1 font-[var(--font-arabic)] text-xl leading-relaxed text-[var(--color-text)]"
                  >
                    {sentence.arabicText}
                  </p>
                  <dl className="mt-2 grid grid-cols-[max-content_1fr] gap-x-3 gap-y-1 border-t border-[var(--color-border)] pt-2 text-xs">
                    {sentence.pronunciationEnglish ? (
                      <>
                        <dt className="text-[var(--color-text-muted)]">
                          Pronunciation
                        </dt>
                        <dd className="text-[var(--color-text-secondary)]">
                          {sentence.pronunciationEnglish}
                        </dd>
                      </>
                    ) : null}
                    {sentence.pronunciationBangla ? (
                      <>
                        <dt lang="bn" className="text-[var(--color-text-muted)]">
                          উচ্চারণ
                        </dt>
                        <dd
                          lang="bn"
                          className="text-[var(--color-text-secondary)]"
                        >
                          {sentence.pronunciationBangla}
                        </dd>
                      </>
                    ) : null}
                    {sentence.meaningEnglish ? (
                      <>
                        <dt className="text-[var(--color-text-muted)]">
                          English meaning
                        </dt>
                        <dd className="text-[var(--color-text-secondary)]">
                          {sentence.meaningEnglish}
                        </dd>
                      </>
                    ) : null}
                    {sentence.meaningBangla ? (
                      <>
                        <dt lang="bn" className="text-[var(--color-text-muted)]">
                          বাংলা অর্থ
                        </dt>
                        <dd
                          lang="bn"
                          className="text-[var(--color-text-secondary)]"
                        >
                          {sentence.meaningBangla}
                        </dd>
                      </>
                    ) : null}
                  </dl>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-white p-5">
            <h2 className="font-[var(--font-heading)] text-sm font-semibold text-[var(--color-text)]">
              Conversation turns
            </h2>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              Built from sentences only — add, reorder, remove, and assign a
              speaker per turn.
            </p>
            {turnsChanged ? (
              <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                Save turn changes before generating conversation audio.
              </p>
            ) : null}
            <div className="mt-4">
              <ConversationTurnBuilder
                turns={conversation.turns}
                onChange={handleTurnsChange}
              />
              {turnsChanged ? (
                <Button
                  type="button"
                  className="mt-3"
                  disabled={isSavingTurns}
                  onClick={() => void handleSaveTurns()}
                >
                  {isSavingTurns ? "Saving…" : "Save turn changes"}
                </Button>
              ) : null}
            </div>
          </section>

          <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-white p-5">
            <h2 className="font-[var(--font-heading)] text-sm font-semibold text-[var(--color-text)]">
              Review & publishing
            </h2>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              Signed in as {role === "ADMIN" ? "Admin" : "Content Manager"} —
              actions below reflect your role.
            </p>
            <div className="mt-4">
              <ContentActionBar
                role={role}
                status={conversation.status}
                onSaveDraft={
                  conversation.status === "DRAFT"
                    ? () => void setStatus("DRAFT")
                    : undefined
                }
                onSubmitForReview={
                  conversation.turns.length > 0
                    ? () => void setStatus("IN_REVIEW")
                    : undefined
                }
                onApprove={() => void setStatus("APPROVED")}
                onReject={() => setRejectOpen(true)}
                onPublish={() => void setStatus("PUBLISHED")}
                isStatusUpdating={isUpdatingStatus}
              />
              {conversation.turns.length === 0 ? (
                <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                  Add at least one sentence before submitting for review.
                </p>
              ) : null}
            </div>
          </section>
        </div>

        <div className="flex flex-col gap-6">
          <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-white p-5 text-xs text-[var(--color-text-muted)]">
            <h2 className="font-[var(--font-heading)] text-sm font-semibold text-[var(--color-text)]">
              Metadata
            </h2>
            <dl className="mt-3 flex flex-col gap-2">
              <div className="flex justify-between">
                <dt>Topic / Situation</dt>
                <dd className="text-[var(--color-text-secondary)]">
                  {conversation.topicName ?? conversation.topic}
                </dd>
              </div>
              {conversation.lessonName ? (
                <div className="flex justify-between">
                  <dt>Lesson</dt>
                  <dd className="text-[var(--color-text-secondary)]">
                    {conversation.lessonName}
                  </dd>
                </div>
              ) : null}
              <div className="flex justify-between">
                <dt>Created by</dt>
                <dd className="text-[var(--color-text-secondary)]">
                  {conversation.createdBy}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>Last updated</dt>
                <dd className="text-[var(--color-text-secondary)]">
                  {new Date(conversation.updatedAt).toLocaleDateString()}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      {editMetaOpen ? (
        <ConversationMetaDialog
          open={editMetaOpen}
          onOpenChange={setEditMetaOpen}
          initialConversation={conversation}
          onSave={handleMetaSave}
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
