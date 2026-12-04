"use client";

import Link from "next/link";
import { ContentStatusBadge } from "@/components/shared/content-status-badge";
import type { Sentence } from "@/lib/types/content";

export function WordSentencesSection({ sentences }: { sentences: Sentence[] }) {
  return (
    <section className="rounded-lg border border-border bg-white p-5">
      <h2 className="font-heading text-sm font-semibold text-text">
        Sentences linked to this word
        <span className="ml-2 text-xs font-normal text-text-muted">
          {sentences.length}
        </span>
      </h2>
      <p className="mt-1 text-xs text-text-secondary">
        Sentences generated for or linked to this word appear here.
      </p>
      {sentences.length > 0 ? (
        <ul className="mt-3 flex flex-col gap-2">
          {sentences.map((sentence) => (
            <li key={sentence.id}>
              <Link
                href={`/admin/sentences/${encodeURIComponent(sentence.id)}`}
                className="flex items-center justify-between gap-3 rounded-default border border-border px-3 py-2 hover:border-primary"
              >
                <span className="min-w-0">
                  <span dir="rtl" lang="ar" className="block font-arabic text-lg">
                    {sentence.arabicText}
                  </span>
                  <span className="mt-1 block truncate text-xs text-text-secondary">
                    {sentence.meaningEnglish}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-xs text-text-muted">
                    {sentence.sentenceKey}
                  </span>
                  <ContentStatusBadge status={sentence.status} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-text-muted">
          No sentences are linked to this word yet.
        </p>
      )}
    </section>
  );
}
