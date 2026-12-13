"use client";

import { useRef, useState } from "react";
import { AlertCircle, Loader2, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DEFAULT_AUDIO_PLAYBACK_RATE } from "@/lib/audio/constants";
import { getEntityAudio } from "@/lib/audio/audio-client";

export function EntityAudioPlayButton({
  entityId,
  entityLabel,
  variant = "DEFAULT",
}: {
  entityId: string;
  entityLabel: string;
  variant?: string;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleToggle() {
    if (isLoading) return;
    const player = audioRef.current;
    if (isPlaying && player) {
      player.pause();
      player.currentTime = 0;
      setIsPlaying(false);
      return;
    }

    if (!player) return;
    setIsLoading(true);
    setError(null);
    try {
      const audio = await getEntityAudio(entityId, variant);
      player.src = audio.playbackUrl;
      player.playbackRate = DEFAULT_AUDIO_PLAYBACK_RATE;
      await player.play();
      setIsPlaying(true);
    } catch (cause) {
      setIsPlaying(false);
      setError(
        cause instanceof Error ? cause.message : "Unable to play this audio.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  const label = isLoading
    ? `Loading ${variant} audio for ${entityLabel}`
    : isPlaying
      ? `Pause ${entityLabel} (${variant})`
      : error
        ? `Retry ${variant} audio for ${entityLabel}: ${error}`
        : `Play ${entityLabel} (${variant})`;

  return (
    <div onClick={(event) => event.stopPropagation()}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={label}
        title={label}
        disabled={isLoading}
        onClick={() => void handleToggle()}
      >
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : error ? (
          <AlertCircle className="h-4 w-4 text-error-text" aria-hidden="true" />
        ) : isPlaying ? (
          <Pause className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Play className="h-4 w-4 translate-x-px" aria-hidden="true" />
        )}
      </Button>
      {error ? (
        <span className="sr-only" role="alert" aria-live="polite">
          {error}
        </span>
      ) : null}
      <audio
        ref={audioRef}
        className="hidden"
        onEnded={() => setIsPlaying(false)}
        onError={() => {
          setIsPlaying(false);
          setError("Unable to play this audio.");
        }}
      />
    </div>
  );
}
