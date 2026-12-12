"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type {
  Conversation,
  ConversationMetaFormValues,
} from "@/lib/types/content";
import { useState } from "react";
import { useEffect } from "react";
import {
  createConversationTopicAction,
  importConversationDialogueAction,
  listConversationTopicsAction,
} from "@/actions/content/conversation-actions";
import type { ConversationTopic } from "@/lib/types/content";

const emptyValues: ConversationMetaFormValues = {
  title: "",
  topic: "",
  topicId: "",
};

export function ConversationMetaDialog({
  open,
  onOpenChange,
  initialConversation,
  onSave,
  onImported,
  createLabel = "Create & add sentences",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialConversation?: Conversation;
  onSave: (values: ConversationMetaFormValues) => Promise<void> | void;
  onImported?: (conversation: Conversation) => Promise<void> | void;
  createLabel?: string;
}) {
  const isEditing = Boolean(initialConversation);
  const [values, setValues] = useState<ConversationMetaFormValues>(
    initialConversation
      ? {
          title: initialConversation.title,
          topic: initialConversation.topic,
          topicId: initialConversation.topicId ?? "",
        }
      : emptyValues,
  );
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [mode, setMode] = useState<"blank" | "dialogue">("blank");
  const [dialogue, setDialogue] = useState("");
  const [topics, setTopics] = useState<ConversationTopic[]>([]);
  const [newTopicName, setNewTopicName] = useState("");

  useEffect(() => {
    if (!open) return;
    void listConversationTopicsAction().then((topicResult) => {
      if (topicResult.success) setTopics(topicResult.data);
    });
  }, [open]);

  function update<K extends keyof ConversationMetaFormValues>(
    key: K,
    value: string,
  ) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  function handleClose(nextOpen: boolean) {
    if (isSaving) return;
    if (!nextOpen) {
      setValues(
        initialConversation
          ? {
              title: initialConversation.title,
              topic: initialConversation.topic,
              topicId: initialConversation.topicId ?? "",
            }
          : emptyValues,
      );
      setSaveError(null);
    }
    onOpenChange(nextOpen);
  }

  async function handleSave() {
    if (isSaving) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      let topicId = values.topicId ?? "";
      let topicName = values.topic.trim();
      if (!topicId && newTopicName.trim()) {
        const result = await createConversationTopicAction(newTopicName);
        if (!result.success) throw new Error(result.error);
        topicId = result.data.id;
        topicName = result.data.name;
        setTopics((prev) => [...prev, result.data]);
      }
      if (!topicId && !topicName) {
        throw new Error("Select or create a topic/situation.");
      }
      if (!initialConversation && mode === "dialogue") {
        const result = await importConversationDialogueAction({
          title: values.title,
          topicId: topicId || "",
          dialogue,
        });
        if (!result.success) throw new Error(result.error);
        await onImported?.(result.data);
        onOpenChange(false);
        return;
      }
      await onSave({
        ...values,
        topicId: topicId || undefined,
        topic: topicName,
      });
      onOpenChange(false);
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "Unable to save conversation details.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit conversation details" : "Create conversation"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update the title and topic/situation."
              : "Start with the basics — add sentences now or import a dialogue."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {saveError ? (
            <p role="alert" className="text-sm text-[var(--color-error-text)]">
              {saveError}
            </p>
          ) : null}
          <div>
            <Label htmlFor="c-title">Title</Label>
            <Input
              id="c-title"
              value={values.title}
              onChange={(e) => update("title", e.target.value)}
              placeholder="Buying Something at a Shop"
            />
          </div>
          {!initialConversation ? (
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={mode === "blank" ? "primary" : "ghost"}
                onClick={() => setMode("blank")}
              >
                Create blank
              </Button>
              <Button
                type="button"
                variant={mode === "dialogue" ? "primary" : "ghost"}
                onClick={() => setMode("dialogue")}
              >
                Import dialogue
              </Button>
            </div>
          ) : null}
          <div>
            <Label htmlFor="c-topic-catalog">Topic / Situation</Label>
            <select
              id="c-topic-catalog"
              className="h-9 w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm"
              value={values.topicId ?? ""}
              onChange={(e) => {
                const topic = topics.find((item) => item.id === e.target.value);
                update("topicId", e.target.value);
                if (topic) update("topic", topic.name);
              }}
            >
              <option value="">Select a topic/situation</option>
              {topics.map((topic) => (
                <option key={topic.id} value={topic.id}>{topic.name}</option>
              ))}
            </select>
            {!values.topicId ? (
              <Input
                className="mt-2"
                value={newTopicName}
                onChange={(e) => setNewTopicName(e.target.value)}
                placeholder="Or create: Cleaning the Room"
              />
            ) : null}
          </div>
          {mode === "dialogue" && !initialConversation ? (
            <div>
              <Label htmlFor="c-dialogue">Arabic dialogue</Label>
              <Textarea
                id="c-dialogue"
                className="min-h-40"
                value={dialogue}
                onChange={(e) => setDialogue(e.target.value)}
                placeholder={"A: الغرفة مرة وسخة اليوم.\nB: أيوة، لازم نكنسها دحين."}
              />
              <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                Use one line per turn with A: or B:.
              </p>
            </div>
          ) : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" disabled={isSaving} onClick={() => handleClose(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={
                isSaving ||
                !values.title.trim() ||
                  (!initialConversation &&
                    mode === "dialogue" &&
                    (!dialogue.trim() ||
                      (!values.topicId && !newTopicName.trim()))) ||
                  (mode === "blank" &&
                    !values.topicId &&
                    !newTopicName.trim() &&
                    !values.topic.trim())
              }
              onClick={() => void handleSave()}
            >
              {isSaving
                ? "Saving…"
                : isEditing
                  ? "Save changes"
                  : createLabel}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
