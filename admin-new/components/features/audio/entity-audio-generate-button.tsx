"use client";

import { useState } from "react";
import { AlertCircle, Loader2, RefreshCw, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { generateEntityAudio } from "@/lib/audio/audio-client";
import { checkAudioPermission } from "@/lib/audio/permissions";
import type { ContentStatus } from "@/lib/types/content";
import { useRole } from "@/lib/role-context";
import { EntityAudioPlayButton } from "./entity-audio-play-button";

export function EntityAudioGenerateButton({
  entityId,
  entityLabel,
  status,
  onGenerate,
  onAudioChange,
  directGenerateVoice,
}: {
  entityId: string;
  entityLabel: string;
  status: ContentStatus;
  onGenerate?: () => Promise<void>;
  onAudioChange?: () => void;
  directGenerateVoice?: "A" | "B";
}) {
  const { role } = useRole();
  const permission = checkAudioPermission(role, status);
  const [isGenerating, setIsGenerating] = useState(false);
  const [resultVariant, setResultVariant] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [linkQueued, setLinkQueued] = useState(false);
  const [voiceRole, setVoiceRole] = useState<"A" | "B">("A");
  const [voiceDialogOpen, setVoiceDialogOpen] = useState(false);
  const activeVoiceRole = directGenerateVoice ?? voiceRole;

  async function handleGenerate(roleToGenerate = activeVoiceRole) {
    if (!permission.canEdit || isGenerating) return;

    setIsGenerating(true);
    setError(null);
    setLinkError(null);
    setLinkQueued(false);

    const variant = `PERSON_${roleToGenerate}`;

    const [audioResult, linkResult] = await Promise.allSettled([
      generateEntityAudio(entityId, { variant, regenerate: true }),
      onGenerate ? Promise.resolve().then(onGenerate) : Promise.resolve(),
    ]);

    if (audioResult.status === "fulfilled") {
      setResultVariant(variant);
      onAudioChange?.();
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
    if (audioResult.status === "fulfilled") setVoiceDialogOpen(false);
  }

  const linkWarningMessage = linkError
    ? `Unable to queue sentence word linking: ${linkError}. Audio generation was not blocked.`
    : null;

  const label = isGenerating
    ? onGenerate
      ? `Generating Person ${activeVoiceRole} audio and linking sentence words for ${entityLabel}`
      : `Generating Person ${activeVoiceRole} audio for ${entityLabel}`
    : resultVariant
      ? `Person ${activeVoiceRole} pronunciation audio generated for ${entityLabel}`
      : error
        ? `Retry audio generation for ${entityLabel}: ${error}`
        : permission.canEdit
          ? directGenerateVoice
            ? `Generate Person ${directGenerateVoice} audio for ${entityLabel}`
            : `Choose an ElevenLabs voice to generate audio for ${entityLabel}`
          : permission.disabledReason ?? `Cannot generate audio for ${entityLabel}`;
  const completedLabel = linkQueued
    ? `${label}. Word-link resync queued.`
    : label;

  return (
    <div
      className="flex items-center gap-1"
      onClick={(event) => event.stopPropagation()}
    >
      {resultVariant ? (
        <>
        <EntityAudioPlayButton
          entityId={entityId}
          entityLabel={entityLabel}
          variant={resultVariant}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Regenerate Person ${activeVoiceRole} audio for ${entityLabel}`}
          title={`Regenerate Person ${activeVoiceRole} pronunciation audio`}
          disabled={!permission.canEdit || isGenerating}
          onClick={() => {
            setError(null);
            if (directGenerateVoice) {
              void handleGenerate(directGenerateVoice);
            } else {
              setVoiceDialogOpen(true);
            }
          }}
        >
          <RefreshCw
            className={`h-4 w-4 ${isGenerating ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
        </Button>
        {linkWarningMessage ? (
          <span title={linkWarningMessage} aria-hidden="true">
            <AlertCircle className="h-4 w-4 text-error-text" aria-hidden="true" />
          </span>
        ) : null}
        <span
          className="sr-only"
          role={linkWarningMessage ? "alert" : "status"}
          aria-live="polite"
        >
          {linkWarningMessage ?? completedLabel}
        </span>
        </>
      ) : (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={label}
          title={label}
          disabled={!permission.canEdit || isGenerating}
          onClick={() => {
            setError(null);
            if (directGenerateVoice) {
              void handleGenerate(directGenerateVoice);
            } else {
              setVoiceDialogOpen(true);
            }
          }}
        >
          {isGenerating ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : error ? (
            <AlertCircle className="h-4 w-4 text-error-text" aria-hidden="true" />
          ) : (
            <Volume2 className="h-4 w-4 text-text-muted" aria-hidden="true" />
          )}
        </Button>
      )}
      {error || linkWarningMessage ? (
        <span className="sr-only" role="alert" aria-live="polite">
          {[linkWarningMessage, error].filter(Boolean).join(" ")}
        </span>
      ) : null}
      {linkQueued ? (
        <span className="sr-only" role="status" aria-live="polite">
          Word linking queued for {entityLabel}
        </span>
      ) : null}
      <Dialog
        open={voiceDialogOpen}
        onOpenChange={(open) => {
          if (!isGenerating) setVoiceDialogOpen(open);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Generate pronunciation audio</DialogTitle>
            <DialogDescription>
              Choose the ElevenLabs voice ID to generate or replace for {entityLabel}.
              Existing audio for the selected voice will be replaced.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <label
              htmlFor={`audio-voice-${entityId}`}
              className="text-sm font-medium text-text"
            >
              ElevenLabs voice ID
            </label>
            <select
              id={`audio-voice-${entityId}`}
              value={voiceRole}
              disabled={isGenerating}
              onChange={(event) => setVoiceRole(event.target.value as "A" | "B")}
              className="h-10 rounded-default border border-border-strong bg-white px-3 text-sm text-text"
            >
              <option value="A">Person A — ElevenLabs Voice ID A</option>
              <option value="B">Person B — ElevenLabs Voice ID B</option>
            </select>
            {isGenerating ? (
              <p role="status" className="flex items-center gap-2 text-sm text-text-secondary">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Generating pronunciation audio…
              </p>
            ) : null}
            {error ? (
              <p role="alert" className="text-sm text-error-text">{error}</p>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              disabled={isGenerating}
              onClick={() => setVoiceDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!permission.canEdit || isGenerating}
              onClick={() => void handleGenerate()}
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Generating…
                </>
              ) : (
                `Generate Person ${voiceRole} audio`
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
