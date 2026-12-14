"use client";

import { useCallback, useState } from "react";
import {
  AlertCircle,
  FileAudio,
  Plus,
  RefreshCw,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { AudioPlayer } from "@/components/shared/audio-player";
import { DeleteConfirmationDialog } from "@/components/shared/delete-confirmation-dialog";
import { EmptyState } from "@/components/shared/empty-state";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { deleteEntityAudio, generateEntityAudio } from "@/lib/audio/audio-client";
import type { EntityAudio } from "@/lib/audio/types";
import { AudioUploadDialog } from "./audio-upload-dialog";
import { useEntityAudio } from "./use-entity-audio";

export interface EntityAudioPanelProps {
  entityId: string;
  entityLabel?: string;
  canEdit?: boolean;
  disabledReason?: string;
  className?: string;
  onAudioChange?: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function EntityAudioPanel({
  entityId,
  entityLabel = "Arabic Audio",
  canEdit = true,
  disabledReason,
  className = "",
  onAudioChange,
}: EntityAudioPanelProps) {
  const { audios, status, error, refetch } = useEntityAudio(entityId);

  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedVariantForUpload, setSelectedVariantForUpload] = useState<string>("DEFAULT");
  const [deleteTarget, setDeleteTarget] = useState<EntityAudio | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [generatingVariant, setGeneratingVariant] = useState<string | null>(null);
  const [voiceDialogOpen, setVoiceDialogOpen] = useState(false);
  const [voiceRole, setVoiceRole] = useState<"A" | "B">("A");
  const [actionError, setActionError] = useState<string | null>(null);

  // Track playback retry per variant to avoid infinite retry loops
  const [hasRetriedVariant, setHasRetriedVariant] = useState<Record<string, boolean>>({});

  const handleOpenUpload = (variantToUse = "DEFAULT") => {
    setSelectedVariantForUpload(variantToUse);
    setUploadDialogOpen(true);
    setActionError(null);
  };

  const handlePlaybackError = async (variant: string) => {
    if (!hasRetriedVariant[variant]) {
      setHasRetriedVariant((prev) => ({ ...prev, [variant]: true }));
      // Presigned URLs expire after 1 hour. Refetch fresh playback URLs once.
      await refetch();
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget || isDeleting) return;

    setIsDeleting(true);
    setActionError(null);

    try {
      await deleteEntityAudio(entityId, deleteTarget.variant);
      setDeleteTarget(null);
      await refetch();
      onAudioChange?.();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to delete audio recording."
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleGenerate = useCallback(
    async (variant = "DEFAULT", regenerate = false) => {
      if (!canEdit || generatingVariant) return;

      setGeneratingVariant(variant);
      setActionError(null);
      try {
        await generateEntityAudio(entityId, { variant, regenerate });
        await refetch();
        onAudioChange?.();
        setVoiceDialogOpen(false);
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : "Failed to generate pronunciation audio."
        );
      } finally {
        setGeneratingVariant(null);
      }
    },
    [canEdit, entityId, generatingVariant, onAudioChange, refetch],
  );

  function openVoiceDialog(preferredRole: "A" | "B" = "A") {
    setVoiceRole(preferredRole);
    setActionError(null);
    setVoiceDialogOpen(true);
  }

  const existingVariants = audios.map((a) => a.variant);

  return (
    <div className={`flex flex-col gap-4 ${className}`}>
      {/* Header section */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Volume2 className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3 className="font-heading text-sm font-semibold text-text">
            Audio Recordings
            {audios.length > 0 ? (
              <span className="ml-1.5 text-xs font-normal text-text-muted">
                ({audios.length})
              </span>
            ) : null}
          </h3>
        </div>

      </div>

      {/* Action error banner */}
      {actionError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-default border border-error/25 bg-error-bg p-3 text-xs text-error-text"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
          <div className="flex-1 font-bengali leading-relaxed">{actionError}</div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-error-text hover:underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Loading state skeleton */}
      {status === "loading" ? (
        <div className="flex flex-col gap-3">
          <div className="rounded-lg border border-border bg-white p-4">
            <div className="flex items-center justify-between pb-3">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-4 w-16" />
            </div>
            <Skeleton className="h-10 w-full rounded-default" />
          </div>
          <div className="rounded-lg border border-border bg-white p-4">
            <div className="flex items-center justify-between pb-3">
              <Skeleton className="h-5 w-20" />
              <Skeleton className="h-4 w-24" />
            </div>
            <Skeleton className="h-10 w-full rounded-default" />
          </div>
        </div>
      ) : null}

      {/* Error state */}
      {status === "error" ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-border bg-white p-6 text-center">
          <AlertCircle className="h-8 w-8 text-error mb-2" aria-hidden="true" />
          <p className="text-sm font-medium text-text">Failed to load audio recordings</p>
          <p className="mt-1 text-xs text-text-muted max-w-sm font-bengali">
            {error || "Unable to retrieve audio variants for this Arabic entity."}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            className="mt-4"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Try again
          </Button>
        </div>
      ) : null}

      {/* Empty state */}
      {status === "success" && audios.length === 0 ? (
        <EmptyState
          icon={VolumeX}
          title="No audio recordings yet"
          description="This entity does not have any pronunciation audio recordings uploaded yet."
          action={
            canEdit ? (
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => openVoiceDialog()}
                  disabled={generatingVariant !== null}
                  className="min-h-[44px]"
                >
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  Generate pronunciation audio
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleOpenUpload("DEFAULT")}
                  className="min-h-[44px]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Upload Audio
                </Button>
              </div>
            ) : null
          }
          className="py-8"
        />
      ) : null}

      {/* Audio variants list */}
      {status === "success" && audios.length > 0 ? (
        <div className="flex flex-col gap-3">
          {audios.map((audio) => (
            <div
              key={audio.id || audio.variant}
              className="flex flex-col gap-3 rounded-lg border border-border bg-white p-4 shadow-sm"
            >
              {/* Variant meta header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="bg-primary/10 text-primary font-mono text-[11px] font-semibold">
                    {audio.variant}
                  </Badge>

                  {audio.speaker ? (
                    <span className="text-xs text-text-secondary">
                      Speaker: <strong className="font-medium text-text">{audio.speaker}</strong>
                    </span>
                  ) : null}
                </div>

                <div className="flex items-center gap-2 text-[11px] text-text-muted">
                  <span>{formatBytes(audio.fileSizeBytes)}</span>
                  <span>·</span>
                  <span className="uppercase">{audio.mimeType.split("/")[1] || "audio"}</span>
                  <span>·</span>
                  <span>{new Date(audio.updatedAt).toLocaleDateString()}</span>
                </div>
              </div>

              {/* Audio player */}
              <div className="pt-1">
                <AudioPlayer
                  src={audio.playbackUrl}
                  label={`${entityLabel} (${audio.variant})`}
                  onError={() => void handlePlaybackError(audio.variant)}
                />
              </div>

              {/* Action buttons (Replace / Delete) */}
              {canEdit ? (
                <div className="flex items-center justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      openVoiceDialog(audio.variant === "PERSON_B" ? "B" : "A")
                    }
                    disabled={generatingVariant !== null}
                    className="text-xs min-h-[36px]"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${generatingVariant === audio.variant ? "animate-spin" : ""}`}
                      aria-hidden="true"
                    />
                    {generatingVariant === audio.variant
                      ? "Generating..."
                      : "Generate / regenerate"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleOpenUpload(audio.variant)}
                    className="hidden sm:inline-flex text-xs text-text-secondary hover:text-text min-h-[36px]"
                  >
                    <FileAudio className="h-3.5 w-3.5" aria-hidden="true" />
                    Replace audio
                  </Button>

                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => setDeleteTarget(audio)}
                    className="text-xs text-error hover:bg-error-bg min-h-[36px]"
                    aria-label={`Delete ${audio.variant} audio variant`}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                  </Button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      <Dialog
        open={voiceDialogOpen}
        onOpenChange={(open) => {
          if (generatingVariant === null) setVoiceDialogOpen(open);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Generate pronunciation audio</DialogTitle>
            <DialogDescription>
              Choose the ElevenLabs voice ID to generate or replace for this
              Arabic entity. Existing audio for the selected voice will be
              replaced.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-text">
              ElevenLabs voice ID
            </span>
            <Tabs
              value={voiceRole}
              onValueChange={(value) => {
                if (value === "A" || value === "B") setVoiceRole(value);
              }}
            >
              <TabsList
                aria-label="Select an ElevenLabs voice ID"
                className="grid w-full grid-cols-2"
              >
                <TabsTrigger value="A" disabled={generatingVariant !== null}>
                  Person A · Voice ID A
                </TabsTrigger>
                <TabsTrigger value="B" disabled={generatingVariant !== null}>
                  Person B · Voice ID B
                </TabsTrigger>
              </TabsList>
              <TabsContent value="A" className="sr-only">
                Generation will use ElevenLabs Voice ID A.
              </TabsContent>
              <TabsContent value="B" className="sr-only">
                Generation will use ElevenLabs Voice ID B.
              </TabsContent>
            </Tabs>
            {generatingVariant ? (
              <p role="status" className="flex items-center gap-2 text-sm text-text-secondary">
                <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                Generating pronunciation audio…
              </p>
            ) : null}
            {actionError ? (
              <p role="alert" className="text-sm text-error-text">{actionError}</p>
            ) : null}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              disabled={generatingVariant !== null}
              onClick={() => setVoiceDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!canEdit || generatingVariant !== null}
              onClick={() => void handleGenerate(`PERSON_${voiceRole}`, true)}
            >
              {generatingVariant !== null ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Generating…
                </>
              ) : (
                `Generate / regenerate Person ${voiceRole}`
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reusable Audio Upload Dialog */}
      <AudioUploadDialog
        open={uploadDialogOpen}
        onOpenChange={setUploadDialogOpen}
        entityId={entityId}
        entityLabel={entityLabel}
        defaultVariant={selectedVariantForUpload}
        existingVariants={existingVariants}
        canEdit={canEdit}
        disabledReason={disabledReason}
        onUploaded={() => {
          void refetch();
          onAudioChange?.();
        }}
      />

      {/* Delete Confirmation Dialog */}
      <DeleteConfirmationDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setDeleteTarget(null);
        }}
        title="Delete Audio Recording"
        description={`Are you sure you want to permanently delete the "${deleteTarget?.variant}" audio variant for this Arabic entity? This action cannot be undone.`}
        confirmLabel={isDeleting ? "Deleting..." : "Delete Recording"}
        onConfirm={() => {
          void handleDeleteConfirm();
        }}
      />
    </div>
  );
}
