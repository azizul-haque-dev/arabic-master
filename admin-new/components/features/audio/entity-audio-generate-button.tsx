"use client";

import { useState } from "react";
import { AlertCircle, Loader2, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { generateEntityAudio, listEntityAudios } from "@/lib/audio/audio-client";
import { checkAudioPermission } from "@/lib/audio/permissions";
import type { ContentStatus } from "@/lib/types/content";
import { useRole } from "@/lib/role-context";
import { EntityAudioPlayButton } from "./entity-audio-play-button";

export function EntityAudioGenerateButton({
  entityId,
  entityLabel,
  status,
<<<<<<< HEAD
  onBeforeGenerate,
=======
  onGenerate,
>>>>>>> 78c449e8b5690cacda6994da497356066db65cf1
}: {
  entityId: string;
  entityLabel: string;
  status: ContentStatus;
<<<<<<< HEAD
  onBeforeGenerate?: () => Promise<void>;
=======
  onGenerate?: () => Promise<void>;
>>>>>>> 78c449e8b5690cacda6994da497356066db65cf1
}) {
  const { role } = useRole();
  const permission = checkAudioPermission(role, status);
  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState<"generated" | "exists" | null>(null);
  const [error, setError] = useState<string | null>(null);
<<<<<<< HEAD
  const [linkWarning, setLinkWarning] = useState<string | null>(null);
=======
  const [linkError, setLinkError] = useState<string | null>(null);
>>>>>>> 78c449e8b5690cacda6994da497356066db65cf1
  const [linkQueued, setLinkQueued] = useState(false);

  async function handleGenerate() {
    if (!permission.canEdit || isGenerating || result) return;

    setIsGenerating(true);
    setError(null);
<<<<<<< HEAD
    setLinkWarning(null);
    setLinkQueued(false);
    try {
      if (onBeforeGenerate) {
        try {
          await onBeforeGenerate();
          setLinkQueued(true);
        } catch (cause) {
          setLinkWarning(
            cause instanceof Error
              ? cause.message
              : "Unable to queue word linking.",
          );
        }
      }

=======
    setLinkError(null);
    setLinkQueued(false);

    const generateAudio = async (): Promise<"generated" | "exists"> => {
>>>>>>> 78c449e8b5690cacda6994da497356066db65cf1
      const audios = await listEntityAudios(entityId);
      if (audios.some((audio) => audio.variant === "DEFAULT")) {
        return "exists";
      }

      await generateEntityAudio(entityId, {
        variant: "DEFAULT",
        regenerate: false,
      });
      return "generated";
    };

    const [audioResult, linkResult] = await Promise.allSettled([
      generateAudio(),
      onGenerate ? Promise.resolve().then(onGenerate) : Promise.resolve(),
    ]);

    if (audioResult.status === "fulfilled") {
      setResult(audioResult.value);
    } else {
      setError(
        audioResult.reason instanceof Error
          ? audioResult.reason.message
          : "Unable to generate entity audio.",
      );
    }

    if (onGenerate) {
      if (linkResult.status === "fulfilled") {
        setLinkQueued(true);
      } else {
        setLinkError(
          linkResult.reason instanceof Error
            ? linkResult.reason.message
            : "Unable to queue sentence word linking.",
        );
      }
    }

    setIsGenerating(false);
  }

  const linkWarningMessage = linkWarning
    ? `Unable to queue word linking: ${linkWarning}. Audio generation was not blocked.`
    : null;

  const label = isGenerating
    ? onGenerate
      ? `Generating audio and linking sentence words for ${entityLabel}`
      : `Generating audio for ${entityLabel}`
    : result === "generated"
      ? `Audio generated and uploaded for ${entityLabel}`
      : result === "exists"
        ? `DEFAULT audio already exists for ${entityLabel}`
        : error
          ? `Retry audio generation for ${entityLabel}: ${error}`
          : permission.canEdit
            ? `Generate DEFAULT audio for ${entityLabel}`
            : permission.disabledReason ?? `Cannot generate audio for ${entityLabel}`;
  const completedLabel = linkQueued
    ? `${label}. Word-link resync queued.`
    : label;

  if (result) {
    return (
      <div className="flex items-center gap-1">
        <EntityAudioPlayButton
          entityId={entityId}
          entityLabel={entityLabel}
        />
<<<<<<< HEAD
        {linkWarningMessage ? (
          <span
            title={linkWarningMessage}
            aria-hidden="true"
          >
            <AlertCircle
              className="h-4 w-4 text-error-text"
              aria-hidden="true"
            />
          </span>
        ) : null}
        <span
          className="sr-only"
          role={linkWarningMessage ? "alert" : "status"}
          aria-live="polite"
        >
          {linkWarningMessage ?? completedLabel}
=======
        {linkQueued ? (
          <span className="sr-only" role="status" aria-live="polite">
            Word linking queued for {entityLabel}
          </span>
        ) : null}
        {linkError ? (
          <span className="sr-only" role="alert">
            {linkError}
          </span>
        ) : null}
        <span className="sr-only" role="status" aria-live="polite">
          {label}
>>>>>>> 78c449e8b5690cacda6994da497356066db65cf1
        </span>
      </div>
    );
  }

  return (
    <div
      className="flex items-center gap-1"
      onClick={(event) => event.stopPropagation()}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={label}
        title={label}
        disabled={!permission.canEdit || isGenerating || Boolean(result)}
        onClick={() => void handleGenerate()}
      >
        {isGenerating ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : error ? (
          <AlertCircle className="h-4 w-4 text-error-text" aria-hidden="true" />
        ) : (
          <Volume2 className="h-4 w-4 text-text-muted" aria-hidden="true" />
        )}
      </Button>
      {linkWarningMessage ? (
        <span title={linkWarningMessage} aria-hidden="true">
          <AlertCircle className="h-4 w-4 text-error-text" />
        </span>
      ) : null}
      {result || error || linkWarningMessage ? (
        <span
          className="sr-only"
          role={error || linkWarningMessage ? "alert" : "status"}
          aria-live="polite"
        >
          {[linkWarningMessage, error, !error && !linkWarningMessage ? completedLabel : null]
            .filter(Boolean)
            .join(" ")}
        </span>
      ) : null}
      {linkQueued ? (
        <span className="sr-only" role="status" aria-live="polite">
          Word linking queued for {entityLabel}
        </span>
      ) : null}
      {linkError ? (
        <span className="sr-only" role="alert">
          {linkError}
        </span>
      ) : null}
    </div>
  );
}
