"use client";

import { Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { convertBanglaPronunciation } from "@/lib/content/convert-bangla-pronunciation";

export function BanglaPronunciationConvertButton({
  value,
  onChange,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label="Convert س to ছ in Bangla pronunciation"
      title="Convert س to ছ in Bangla pronunciation"
      disabled={disabled}
      onClick={() => onChange(convertBanglaPronunciation(value))}
      className="h-8 w-8"
    >
      <Languages className="h-4 w-4" aria-hidden="true" />
    </Button>
  );
}
