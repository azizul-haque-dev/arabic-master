"use client";

import { SentenceSelector } from "@/components/features/conversations/sentence-selector";
import { DeleteConfirmationDialog } from "@/components/shared/delete-confirmation-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ConversationTurn, Sentence } from "@/lib/types/content";
import {
  ChevronDown,
  ChevronUp,
  GripVertical,
  Plus,
  Trash2,
} from "lucide-react";
import { useState, type DragEvent } from "react";

export function ConversationTurnBuilder({
  turns,
  onChange,
}: {
  turns: ConversationTurn[];
  onChange: (turns: ConversationTurn[]) => void;
}) {
  const [addOpen, setAddOpen] = useState(false);
  const [turnToRemove, setTurnToRemove] = useState<ConversationTurn | null>(null);
  const [turnToReorder, setTurnToReorder] = useState<{
    id: string;
    targetIndex: number;
    fromOrder: number;
    toOrder: number;
  } | null>(null);
  const [draggedTurnId, setDraggedTurnId] = useState<string | null>(null);
  const [dragOverTurnId, setDragOverTurnId] = useState<string | null>(null);

  function renumber(list: ConversationTurn[]) {
    return list.map((t, i) => ({ ...t, order: i + 1 }));
  }

  function addTurn(sentence: Sentence) {
    const newTurn: ConversationTurn = {
      id: crypto.randomUUID(),
      order: turns.length + 1,
      speaker: turns.length % 2 === 0 ? "Customer" : "Seller",
      voiceRole: turns.length % 2 === 0 ? "A" : "B",
      sentenceId: sentence.id,
      sentence: {
        sentenceKey: sentence.sentenceKey,
        arabicText: sentence.arabicText,
        meaningEnglish: sentence.meaningEnglish,
        meaningBangla: sentence.meaningBangla,
      },
    };
    onChange(renumber([...turns, newTurn]));
    setAddOpen(false);
  }

  function removeTurn(id: string) {
    onChange(renumber(turns.filter((t) => t.id !== id)));
  }

  function requestReorder(sourceIndex: number, targetIndex: number) {
    if (
      sourceIndex < 0 ||
      sourceIndex >= turns.length ||
      targetIndex < 0 ||
      targetIndex >= turns.length ||
      sourceIndex === targetIndex
    ) {
      return;
    }

    setTurnToReorder({
      id: turns[sourceIndex].id,
      targetIndex,
      fromOrder: sourceIndex + 1,
      toOrder: targetIndex + 1,
    });
  }

  function confirmReorder() {
    if (!turnToReorder) return;
    const sourceIndex = turns.findIndex((turn) => turn.id === turnToReorder.id);
    if (sourceIndex < 0) {
      setTurnToReorder(null);
      return;
    }

    const next = [...turns];
    const [movingTurn] = next.splice(sourceIndex, 1);
    if (!movingTurn) {
      setTurnToReorder(null);
      return;
    }
    next.splice(Math.min(turnToReorder.targetIndex, next.length), 0, movingTurn);
    onChange(renumber(next));
    setTurnToReorder(null);
  }

  function handleDragStart(event: DragEvent<HTMLSpanElement>, turnId: string) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", turnId);
    setDraggedTurnId(turnId);
  }

  function handleDragOver(event: DragEvent<HTMLLIElement>, turnId: string) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    setDragOverTurnId(turnId);
  }

  function handleDrop(event: DragEvent<HTMLLIElement>, targetTurnId: string) {
    event.preventDefault();
    const sourceTurnId =
      event.dataTransfer.getData("text/plain") || draggedTurnId;
    setDraggedTurnId(null);
    setDragOverTurnId(null);
    if (!sourceTurnId || sourceTurnId === targetTurnId) return;

    const sourceIndex = turns.findIndex((turn) => turn.id === sourceTurnId);
    const targetIndex = turns.findIndex((turn) => turn.id === targetTurnId);
    if (sourceIndex < 0 || targetIndex < 0) return;

    requestReorder(sourceIndex, targetIndex);
  }

  function updateSpeaker(id: string, speaker: string) {
    onChange(turns.map((t) => (t.id === id ? { ...t, speaker } : t)));
  }

  function updateVoiceRole(id: string, voiceRole: "A" | "B") {
    onChange(turns.map((t) => (t.id === id ? { ...t, voiceRole } : t)));
  }

  const pendingTurn = turnToReorder
    ? turns.find((turn) => turn.id === turnToReorder.id)
    : null;

  return (
    <div className="flex flex-col gap-3">
      {turns.length === 0 ? (
        <div className="rounded-[var(--radius-default)] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-neutral-bg)] px-4 py-8 text-center text-sm text-[var(--color-text-muted)]">
          No turns yet. Add a sentence to start building this conversation.
        </div>
      ) : (
        <ol className="flex flex-col gap-2">
          {turns.map((turn, index) => {
            const sentence = turn.sentence;
            return (
              <li
                key={turn.id}
                onDragOver={(event) => handleDragOver(event, turn.id)}
                onDrop={(event) => handleDrop(event, turn.id)}
                className={`flex items-start gap-3 rounded-[var(--radius-default)] border bg-white p-3.5 transition-colors ${
                  dragOverTurnId === turn.id
                    ? "border-[var(--color-primary)] bg-[var(--color-primary-light)]/10"
                    : "border-[var(--color-border)]"
                } ${draggedTurnId === turn.id ? "opacity-50" : ""}`}
              >
                <div className="flex flex-col items-center gap-1 pt-1">
                  <span
                    draggable
                    onDragStart={(event) => handleDragStart(event, turn.id)}
                    onDragEnd={() => {
                      setDraggedTurnId(null);
                      setDragOverTurnId(null);
                    }}
                    title="Drag to reorder"
                    aria-label={`Drag to reorder turn ${turn.order}`}
                    className="cursor-grab touch-none text-[var(--color-text-muted)] active:cursor-grabbing"
                  >
                    <GripVertical className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-semibold text-[var(--color-text-muted)]">
                    {turn.order}
                  </span>
                </div>

                <div className="flex-1">
                  <div className="mb-2 flex max-w-96 gap-2">
                    <Input
                      value={turn.speaker}
                      onChange={(e) => updateSpeaker(turn.id, e.target.value)}
                      placeholder="Speaker (e.g. Customer)"
                      className="h-9 flex-1 text-sm"
                      aria-label={`Speaker for turn ${turn.order}`}
                    />
                    <select
                      value={turn.voiceRole}
                      onChange={(e) =>
                        updateVoiceRole(
                          turn.id,
                          e.target.value === "B" ? "B" : "A",
                        )
                      }
                      className="h-9 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-white px-2 text-sm"
                      aria-label={`Voice for turn ${turn.order}`}
                    >
                      <option value="A">Voice A</option>
                      <option value="B">Voice B</option>
                    </select>
                  </div>
                  {sentence ? (
                    <div>
                      <p
                        dir="rtl"
                        lang="ar"
                        className="font-[var(--font-arabic)] text-xl leading-relaxed text-[var(--color-text)]"
                      >
                        {sentence.arabicText}
                      </p>
                      <p className="text-xs text-[var(--color-text-secondary)]">
                        {sentence.meaningEnglish}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--color-text-muted)]">
                        {sentence.sentenceKey ?? turn.sentenceId}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--color-error-text)]">
                      Sentence not found.
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => requestReorder(index, index - 1)}
                    disabled={index === 0}
                    aria-label={`Move turn ${turn.order} up`}
                    className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-muted)] hover:bg-[var(--color-neutral-bg)] disabled:opacity-30"
                  >
                    <ChevronUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => requestReorder(index, index + 1)}
                    disabled={index === turns.length - 1}
                    aria-label={`Move turn ${turn.order} down`}
                    className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-muted)] hover:bg-[var(--color-neutral-bg)] disabled:opacity-30"
                  >
                    <ChevronDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setTurnToRemove(turn)}
                    aria-label={`Remove turn ${turn.order}`}
                    className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-muted)] hover:bg-[var(--color-error-bg)] hover:text-[var(--color-error-text)]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <button
        type="button"
        onClick={() => setAddOpen(true)}
        className="flex items-center justify-center gap-2 rounded-[var(--radius-default)] border border-dashed border-[var(--color-border-strong)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-primary)] transition-colors hover:bg-[var(--color-primary-light)]/15"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        Add sentence
      </button>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add a sentence</DialogTitle>
            <DialogDescription>
              Search existing sentences. Conversations are built from sentences
              — not Arabic entities directly.
            </DialogDescription>
          </DialogHeader>
          <SentenceSelector onSelect={addTurn} />
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(turnToReorder)}
        onOpenChange={(open) => {
          if (!open) setTurnToReorder(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reorder conversation line?</DialogTitle>
            <DialogDescription>
              {turnToReorder ? (
                <>
                  {`Are you sure you want to move line ${turnToReorder.fromOrder} to position ${turnToReorder.toOrder}?`}
                  {pendingTurn?.sentence?.arabicText ? (
                    <span
                      dir="rtl"
                      lang="ar"
                      className="mt-2 block font-[var(--font-arabic)] text-base"
                    >
                      {pendingTurn.sentence.arabicText}
                    </span>
                  ) : null}
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setTurnToReorder(null)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={confirmReorder}>
              Reorder line
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DeleteConfirmationDialog
        open={Boolean(turnToRemove)}
        onOpenChange={(open) => {
          if (!open) setTurnToRemove(null);
        }}
        title={
          turnToRemove
            ? `Remove conversation line ${turnToRemove.order}?`
            : "Remove conversation line?"
        }
        description={
          turnToRemove
            ? `Are you sure you want to remove "${turnToRemove.speaker}: ${turnToRemove.sentence?.arabicText ?? "sentence unavailable"}" from this conversation? The sentence itself will remain available.`
            : "This removes the line from this conversation only. The sentence itself will remain available."
        }
        confirmLabel="Remove line"
        onConfirm={() => {
          if (turnToRemove) removeTurn(turnToRemove.id);
          setTurnToRemove(null);
        }}
      />
    </div>
  );
}
