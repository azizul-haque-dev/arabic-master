"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CopyArabicTextButton({ text }: { text: string }) {
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">("idle");
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    },
    [],
  );

  async function handleCopy() {
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    resetTimerRef.current = null;

    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus("copied");
      resetTimerRef.current = setTimeout(() => {
        setCopyStatus("idle");
        resetTimerRef.current = null;
      }, 2500);
    } catch {
      setCopyStatus("error");
    }
  }

  const statusMessage =
    copyStatus === "copied"
      ? "Arabic text copied."
      : copyStatus === "error"
        ? "Unable to copy Arabic text."
        : "";

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-7 w-7 shrink-0 text-text-muted hover:text-primary"
        aria-label={
          copyStatus === "copied"
            ? "Arabic text copied"
            : copyStatus === "error"
              ? "Unable to copy Arabic text"
              : "Copy Arabic text"
        }
        title={
          copyStatus === "copied"
            ? "Arabic text copied"
            : copyStatus === "error"
              ? "Unable to copy Arabic text"
              : "Copy Arabic text"
        }
        disabled={!text.trim()}
        onClick={() => void handleCopy()}
      >
        {copyStatus === "copied" ? (
          <Check className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Copy className="h-4 w-4" aria-hidden="true" />
        )}
      </Button>
      {statusMessage ? (
        <span
          className="sr-only"
          role={copyStatus === "error" ? "alert" : "status"}
          aria-live={copyStatus === "error" ? "assertive" : "polite"}
        >
          {statusMessage}
        </span>
      ) : null}
    </>
  );
}
