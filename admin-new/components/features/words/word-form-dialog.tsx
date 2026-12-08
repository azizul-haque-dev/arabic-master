"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Volume2 } from "lucide-react";
import { EntitySelector } from "@/components/features/arabic-entities/entity-selector";
import { EntityFormDialog } from "@/components/features/arabic-entities/entity-form-dialog";
import { mockArabicEntities } from "@/lib/mock-data/arabic-entities";
import type { ArabicEntity, EntityFormValues, Word, WordFormValues, WordType } from "@/lib/types/content";
import { WORD_TYPE_LABEL } from "@/lib/types/content";
import { generateNextEntityKey } from "@/lib/key-generators";
import { normalizeArabic } from "@/lib/normalize-arabic";
import { AudioUploadDialog } from "@/components/features/audio/audio-upload-dialog";
import { checkAudioPermission } from "@/lib/audio/permissions";
import { useRole } from "@/lib/role-context";
import { BanglaPronunciationConvertButton } from "@/components/shared/bangla-pronunciation-convert-button";

const emptyValues: WordFormValues = {
  meaningBangla: "",
  meaningEnglish: "",
  pronunciationBangla: "",
  pronunciationEnglish: "",
  feminineBangla: "ছেলে এবং মেয়ে উভয়ের জন্য একই রূপ",
  feminineEnglish: "Same for both genders",
  whenToUseBangla: "",
  whenToUseEnglish: "",
  wordType: "OTHER",
  category: "",
};

export function WordFormDialog({
  open,
  onOpenChange,
  initialWord,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Pass an existing word to edit it (entity becomes fixed); omit to create a new one. */
  initialWord?: Word;
  onSave: (entity: ArabicEntity, values: WordFormValues) => Promise<void>;
}) {
  const isEditing = Boolean(initialWord);
  const initialEntity = initialWord
    ? {
        id: initialWord.entityId,
        entityKey: initialWord.entityId,
        arabicText: initialWord.arabicText,
        normalizedText: initialWord.arabicText.trim(),
        meaningBangla: initialWord.meaningBangla,
        meaningEnglish: initialWord.meaningEnglish,
        pronunciationBangla: initialWord.pronunciationBangla,
        pronunciationEnglish: initialWord.pronunciationEnglish,
        hasAudio: false,
        status: initialWord.status,
        wordUsageCount: 1,
        sentenceUsageCount: 0,
        conversationUsageCount: 0,
        createdBy: initialWord.createdBy,
        createdAt: initialWord.createdAt,
        updatedAt: initialWord.updatedAt,
      }
    : null;

  const { role } = useRole();
  const [step, setStep] = useState<"entity" | "details">(isEditing ? "details" : "entity");
  const [selectedEntity, setSelectedEntity] = useState<ArabicEntity | null>(initialEntity);
  const [entityCreateOpen, setEntityCreateOpen] = useState(false);
  const [entityCreatePrefill, setEntityCreatePrefill] = useState("");
  const [audioUploadOpen, setAudioUploadOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [values, setValues] = useState<WordFormValues>(
    initialWord
      ? {
          meaningBangla: initialWord.meaningBangla,
          meaningEnglish: initialWord.meaningEnglish,
          pronunciationBangla: initialWord.pronunciationBangla,
          pronunciationEnglish: initialWord.pronunciationEnglish,
          feminineBangla: initialWord.feminineBangla,
          feminineEnglish: initialWord.feminineEnglish,
          whenToUseBangla: initialWord.whenToUseBangla,
          whenToUseEnglish: initialWord.whenToUseEnglish,
          wordType: initialWord.wordType,
          category: initialWord.category,
        }
      : emptyValues,
  );

  function update<K extends keyof WordFormValues>(key: K, value: WordFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  function reset() {
    setStep(isEditing ? "details" : "entity");
    setSelectedEntity(initialEntity);
    setValues(
      initialWord
        ? {
            meaningBangla: initialWord.meaningBangla,
            meaningEnglish: initialWord.meaningEnglish,
            pronunciationBangla: initialWord.pronunciationBangla,
            pronunciationEnglish: initialWord.pronunciationEnglish,
            feminineBangla: initialWord.feminineBangla,
            feminineEnglish: initialWord.feminineEnglish,
            whenToUseBangla: initialWord.whenToUseBangla,
            whenToUseEnglish: initialWord.whenToUseEnglish,
            wordType: initialWord.wordType,
            category: initialWord.category,
          }
        : emptyValues,
    );
  }

  function handleClose(nextOpen: boolean) {
    if (isSaving) return;
    if (!nextOpen) {
      reset();
      setSaveError(null);
    }
    onOpenChange(nextOpen);
  }

  async function handleSave() {
    if (!selectedEntity || isSaving) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      await onSave(selectedEntity, values);
      reset();
      setSaveError(null);
      onOpenChange(false);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Unable to save word.");
    } finally {
      setIsSaving(false);
    }
  }

  function handleEntitySelected(entity: ArabicEntity) {
    setSelectedEntity(entity);
    setStep("details");
  }

  function handleNewEntitySaved(formValues: EntityFormValues) {
    const normalized = normalizeArabic(formValues.arabicText);
    const existing = mockArabicEntities.find((e) => e.normalizedText === normalized);
    if (existing) {
      setEntityCreateOpen(false);
      handleEntitySelected(existing);
      return;
    }
    const newEntity: ArabicEntity = {
      id: crypto.randomUUID(),
      entityKey: generateNextEntityKey(mockArabicEntities),
      arabicText: formValues.arabicText,
      normalizedText: normalized,
      meaningBangla: formValues.meaningBangla,
      meaningEnglish: formValues.meaningEnglish,
      pronunciationBangla: formValues.pronunciationBangla,
      pronunciationEnglish: formValues.pronunciationEnglish,
      hasAudio: false,
      status: "DRAFT",
      wordUsageCount: 0,
      sentenceUsageCount: 0,
      conversationUsageCount: 0,
      createdBy: "You",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setEntityCreateOpen(false);
    handleEntitySelected(newEntity);
  }

  return (
    <>
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{isEditing ? "Edit word" : "Create word"}</DialogTitle>
            <DialogDescription>
              {step === "entity"
                ? "Every Word reuses a canonical Arabic Entity — search before creating a new one."
                : "Add the learner-facing details for this word."}
            </DialogDescription>
          </DialogHeader>

          {step === "entity" ? (
            <EntitySelector
              onSelect={handleEntitySelected}
              onCreateNew={(query) => {
                setEntityCreatePrefill(query);
                setEntityCreateOpen(true);
              }}
            />
          ) : (
            <div className="flex flex-col gap-4">
              {selectedEntity ? (
                <div className="flex flex-col gap-2 rounded-default border border-border bg-background p-3.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p dir="rtl" lang="ar" className="font-arabic text-2xl text-text">
                        {selectedEntity.arabicText}
                      </p>
                      <p className="text-xs text-text-muted">
                        {selectedEntity.entityKey} · canonical Arabic Entity
                      </p>
                    </div>
                    {!isEditing ? (
                      <button
                        type="button"
                        onClick={() => setStep("entity")}
                        className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                        Change
                      </button>
                    ) : null}
                  </div>

                  <div className="flex items-center justify-between border-t border-border/70 pt-2 text-xs">
                    <span className="flex items-center gap-1.5 text-text-secondary">
                      <Volume2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      Entity audio: {selectedEntity.hasAudio ? "Attached" : "Not attached"}
                    </span>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setAudioUploadOpen(true)}
                      className="min-h-[32px] text-xs py-1 px-2.5"
                    >
                      {selectedEntity.hasAudio ? "Replace audio" : "Add audio"}
                    </Button>
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="w-meaning-en">Meaning (English)</Label>
                  <Textarea
                    id="w-meaning-en"
                    rows={3}
                    value={values.meaningEnglish}
                    onChange={(e) => update("meaningEnglish", e.target.value)}
                    placeholder="Cheap"
                  />
                </div>
                <div>
                  <Label htmlFor="w-meaning-bn">Meaning (Bangla)</Label>
                  <Textarea
                    id="w-meaning-bn"
                    rows={3}
                    value={values.meaningBangla}
                    onChange={(e) => update("meaningBangla", e.target.value)}
                    placeholder="সস্তা"
                    className="font-bengali"
                  />
                </div>
                <div>
                  <Label htmlFor="w-pron-en">Pronunciation (English)</Label>
                  <Textarea
                    id="w-pron-en"
                    rows={2}
                    value={values.pronunciationEnglish}
                    onChange={(e) => update("pronunciationEnglish", e.target.value)}
                    placeholder="Rakhees"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="w-pron-bn">Pronunciation (Bangla)</Label>
                    <BanglaPronunciationConvertButton
                      value={values.pronunciationBangla}
                      onChange={(value) => update("pronunciationBangla", value)}
                    />
                  </div>
                  <Textarea
                    id="w-pron-bn"
                    rows={2}
                    value={values.pronunciationBangla}
                    onChange={(e) => update("pronunciationBangla", e.target.value)}
                    placeholder="রাখিস"
                    className="font-bengali"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="w-feminine-en">Feminine form / pronunciation (English)</Label>
                  <Textarea
                    id="w-feminine-en"
                    rows={2}
                    value={values.feminineEnglish}
                    onChange={(e) => update("feminineEnglish", e.target.value)}
                    placeholder="Inti (إنتِ)"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="w-feminine-bn">Feminine form / pronunciation (Bangla)</Label>
                    <BanglaPronunciationConvertButton
                      value={values.feminineBangla}
                      onChange={(value) => update("feminineBangla", value)}
                    />
                  </div>
                  <Textarea
                    id="w-feminine-bn"
                    rows={2}
                    value={values.feminineBangla}
                    onChange={(e) => update("feminineBangla", e.target.value)}
                    placeholder="ইন্তি (إنتِ)"
                    className="font-bengali"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="w-when-en">When to use (English)</Label>
                <Textarea
                  id="w-when-en"
                  rows={4}
                  value={values.whenToUseEnglish}
                  onChange={(e) => update("whenToUseEnglish", e.target.value)}
                  placeholder="To describe a low price, typically while shopping"
                />
              </div>
              <div>
                <Label htmlFor="w-when-bn">When to use (Bangla)</Label>
                <Textarea
                  id="w-when-bn"
                  rows={4}
                  value={values.whenToUseBangla}
                  onChange={(e) => update("whenToUseBangla", e.target.value)}
                  placeholder="দাম কম বোঝাতে, সাধারণত shopping-এর সময়"
                  className="font-bengali"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="w-type">Word type</Label>
                  <select
                    id="w-type"
                    value={values.wordType}
                    onChange={(e) => update("wordType", e.target.value as WordType)}
                    className="h-11 w-full rounded-default border border-border-strong bg-white px-3 text-sm focus-visible:outline-none focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/10"
                  >
                    {Object.entries(WORD_TYPE_LABEL).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-[11px] text-text-muted">
                    Grammar variants (by type) are Phase 2 — not editable here yet.
                  </p>
                </div>
                <div>
                  <Label htmlFor="w-category">Category</Label>
                  <Textarea
                    id="w-category"
                    rows={2}
                    value={values.category}
                    onChange={(e) => update("category", e.target.value)}
                    placeholder="Shopping"
                  />
                </div>
              </div>

              {saveError ? <p role="alert" className="text-sm text-error-text">{saveError}</p> : null}

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="ghost" disabled={isSaving} onClick={() => handleClose(false)}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  disabled={
                    !selectedEntity ||
                    isSaving ||
                    !values.meaningEnglish.trim() ||
                    !values.meaningBangla.trim() ||
                    !values.pronunciationEnglish.trim() ||
                    !values.pronunciationBangla.trim() ||
                    !values.feminineEnglish.trim() ||
                    !values.feminineBangla.trim() ||
                    !values.whenToUseEnglish.trim() ||
                    !values.whenToUseBangla.trim() ||
                    !values.category.trim()
                  }
                  onClick={() => void handleSave()}
                >
                  {isSaving
                    ? "Saving…"
                    : isEditing
                      ? "Save changes"
                      : "Save draft"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Nested: creating a brand-new Arabic Entity from inside the Word flow */}
      <EntityFormDialog
        open={entityCreateOpen}
        onOpenChange={setEntityCreateOpen}
        prefillArabicText={entityCreatePrefill}
        onSaveDraft={handleNewEntitySaved}
        onUseExisting={handleEntitySelected}
      />

      {selectedEntity ? (
        <AudioUploadDialog
          open={audioUploadOpen}
          onOpenChange={setAudioUploadOpen}
          entityId={selectedEntity.id}
          entityLabel={selectedEntity.arabicText}
          canEdit={checkAudioPermission(role, selectedEntity.status).canEdit}
          disabledReason={checkAudioPermission(role, selectedEntity.status).disabledReason}
          onUploaded={() => {
            setSelectedEntity((prev) => (prev ? { ...prev, hasAudio: true } : null));
          }}
        />
      ) : null}
    </>
  );
}
