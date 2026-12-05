import { describe, expect, it, vi } from 'vitest';
import { PgDialect } from 'drizzle-orm/pg-core';
import type { SQL } from 'drizzle-orm';
import { LessonRepository } from './lesson.repository.js';
import type { Executor } from '../../../database/db.js';

describe('LessonRepository.wordPreviews', () => {
  it('projects whether each word has a sentence linked by relatedWordId', async () => {
    let selectedFields: Record<string, unknown> | undefined;
    let builder: {
      from: (...args: unknown[]) => typeof builder;
      leftJoin: (...args: unknown[]) => typeof builder;
      where: (...args: unknown[]) => Promise<Record<string, unknown>[]>;
    };
    const rows = [{ id: 'word-1', hasRelatedSentence: true }];
    const mockExecutor = {
      select: vi.fn((fields: Record<string, unknown>) => {
        selectedFields = fields;
        builder = {
          from: () => builder,
          leftJoin: () => builder,
          where: async () => rows,
        };
        return builder;
      }),
    } as unknown as Executor;

    await expect(
      LessonRepository.wordPreviews(['word-1'], mockExecutor),
    ).resolves.toEqual(rows);

    const sentenceLink = selectedFields?.hasRelatedSentence;
    expect(sentenceLink).toBeDefined();
    const query = new PgDialect().sqlToQuery(sentenceLink as SQL);
    expect(query.sql).toContain('EXISTS');
    expect(query.sql).toContain('"Sentence"."relatedWordId"');
    expect(query.sql).toContain('"Word"."id"');
  });
});
