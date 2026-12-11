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
  onGenerate,
}: {
  entityId: string;
  entityLabel: string;
  status: ContentStatus;
  onGenerate?: () => Promise<void>;
}) {
  const { role } = useRole();
  const permission = checkAudioPermission(role, status);
  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState<"generated" | "exists" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [linkQueued, setLinkQueued] = useState(false);

  async function handleGenerate() {
    if (!permission.canEdit || isGenerating || result) return;

    setIsGenerating(true);
    setError(null);
    setLinkError(null);
    setLinkQueued(false);

    const generateAudio = async (): Promise<"generated" | "exists"> => {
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

  if (result) {
    return (
      <div>
        <EntityAudioPlayButton
          entityId={entityId}
          entityLabel={entityLabel}
        />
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
        </span>
      </div>
    );
  }

  return (
    <div onClick={(event) => event.stopPropagation()}>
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
      {result || error ? (
        <span
          className="sr-only"
          role={error ? "alert" : "status"}
          aria-live="polite"
        >
          {error ?? label}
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
