import { describe, expect, it, vi } from 'vitest';
import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import type { Executor } from '../../database/db.js';
import { SentenceRepository } from './sentence.repository.js';

describe('SentenceRepository.list audio filter', () => {
  it.each(['with', 'without'] as const)(
    'matches any audio variant when filtering for audio %s',
    async (audio) => {
      const whereConditions: SQL[] = [];
      let selectIndex = 0;
      type QueryBuilder = {
        from: (...args: unknown[]) => QueryBuilder;
        innerJoin: (...args: unknown[]) => QueryBuilder;
        where: (condition?: SQL) => QueryBuilder | Promise<{ total: number }[]>;
        orderBy: (...args: unknown[]) => QueryBuilder;
        limit: (...args: unknown[]) => Promise<unknown[]>;
        offset: (...args: unknown[]) => QueryBuilder;
      };

      const mockExecutor = {
        select: vi.fn(() => {
          const index = selectIndex++;
          let builder: QueryBuilder;
          builder = {
            from: () => builder,
            innerJoin: () => builder,
            where: (condition) => {
              if (condition) whereConditions.push(condition);
              return index === 0 ? Promise.resolve([{ total: 0 }]) : builder;
            },
            orderBy: () => builder,
            limit: () => Promise.resolve([]),
            offset: () => builder,
          };
          return builder;
        }),
      } as unknown as Executor;

      await SentenceRepository.list(
        { page: 1, limit: 20, audio },
        mockExecutor,
      );

      const filterSql = new PgDialect().sqlToQuery(whereConditions[0]).sql;
      expect(filterSql).toContain('"ArabicEntityAudio"."entityId"');
      expect(filterSql).not.toContain('"ArabicEntityAudio"."variant"');
    },
  );
});
