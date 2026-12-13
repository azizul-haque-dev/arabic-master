import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { ArabicEntityRepository } from './arabic-entity.repository.js';
import { ConflictError } from '../../common/errors/app-error.js';
import { db, type Executor, type Tx } from '../../database/db.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ArabicEntityRepository.create', () => {
  it('uses read-committed transactions for generated-key retries', async () => {
    const entity = {
      id: 'entity-1',
      entityKey: 'AE-1001',
      arabicText: 'مرحبا',
      normalizedText: 'مرحبا',
      audioUrl: null,
      meaningBangla: null,
      meaningEnglish: null,
      pronunciationBangla: '',
      pronunciationEnglish: '',
      status: 'DRAFT' as const,
      rejectionReason: null,
      createdById: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const mockExecutor = {
      execute: vi.fn().mockResolvedValue({ rows: [] }),
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([]),
          }),
        }),
      }),
      insert: vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([entity]),
        }),
      }),
    } as unknown as Tx;
    const transaction = vi.spyOn(db, 'transaction').mockImplementation(
      (callback) => callback(mockExecutor as never),
    );

    await expect(
      ArabicEntityRepository.create({ arabicText: 'مرحبا' }),
    ).resolves.toMatchObject({ entityKey: 'AE-1001' });

    expect(transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'read committed',
    });
  });

  describe('ArabicEntityRepository.list', () => {
    it('selects whether DEFAULT audio exists for each entity', async () => {
      let selectIndex = 0;
      let selectedAudioExpression: SQL | undefined;
      type QueryBuilder = {
        from: (...args: unknown[]) => QueryBuilder;
        where: (condition?: SQL) => QueryBuilder | Promise<{ total: number }[]>;
        orderBy: (...args: unknown[]) => QueryBuilder;
        limit: (...args: unknown[]) => QueryBuilder;
        offset: (...args: unknown[]) => Promise<unknown[]>;
      };

      const mockExecutor = {
        select: vi.fn((selection?: unknown) => {
          const index = selectIndex++;
          if (index === 1 && selection && typeof selection === 'object') {
            const value = (selection as Record<string, unknown>).hasDefaultAudio;
            if (value) selectedAudioExpression = value as SQL;
          }
          let builder: QueryBuilder;
          builder = {
            from: () => builder,
            where: () =>
              index === 0 ? Promise.resolve([{ total: 0 }]) : builder,
            orderBy: () => builder,
            limit: () => builder,
            offset: () => Promise.resolve([]),
          };
          return builder;
        }),
      } as unknown as Executor;

      await ArabicEntityRepository.list(
        { page: 1, limit: 20 },
        mockExecutor,
      );

      if (!selectedAudioExpression) {
        throw new Error('Entity list did not select DEFAULT audio state.');
      }
      const query = new PgDialect().sqlToQuery(selectedAudioExpression);
      expect(query.sql).toContain('"ArabicEntityAudio"."variant"');
      expect(query.sql).toContain("= 'DEFAULT'");
      expect(query.sql).toContain('"ArabicEntity"."audioUrl"');
    });

    it('matches entities missing any selected ArabicEntity field', async () => {
      const whereConditions: SQL[] = [];
      let selectIndex = 0;
      type QueryBuilder = {
        from: (...args: unknown[]) => QueryBuilder;
        where: (condition?: SQL) => QueryBuilder | Promise<{ total: number }[]>;
        orderBy: (...args: unknown[]) => QueryBuilder;
        limit: (...args: unknown[]) => QueryBuilder;
        offset: (...args: unknown[]) => Promise<unknown[]>;
      };

      const mockExecutor = {
        select: vi.fn(() => {
          const index = selectIndex++;
          let builder: QueryBuilder;
          builder = {
            from: () => builder,
            where: (condition) => {
              if (condition) whereConditions.push(condition);
              return index === 0
                ? Promise.resolve([{ total: 5 }])
                : builder;
            },
            orderBy: () => builder,
            limit: () => builder,
            offset: () => Promise.resolve([]),
          };
          return builder;
        }),
      } as unknown as Executor;

      await ArabicEntityRepository.list(
        {
          page: 1,
          limit: 50,
          missing: ['meaningEnglish', 'pronunciationBangla'],
        },
        mockExecutor,
      );

      const query = new PgDialect().sqlToQuery(whereConditions[0]);
      expect(query.sql).toContain('"ArabicEntity"."meaningEnglish"');
      expect(query.sql).toContain('"ArabicEntity"."pronunciationBangla"');
      expect(query.sql).toMatch(/\sor\s/i);
    });
  });

  describe('ArabicEntityRepository.findDetailedById', () => {
    it('returns linked Word and Sentence references', async () => {
      const queryResults = [
        [{ id: 'entity-1', entityKey: 'AE-1001' }],
        [{ id: 'word-1', wordKey: 'W-2001', meaningEn: 'book', meaningBn: 'বই' }],
        [{
          id: 'sentence-1',
          sentenceKey: 'SNT-1001',
          meaningEn: 'I want a book.',
          meaningBn: 'আমি একটি বই চাই।',
          sentenceType: 'SHORT',
        }],
        [{
          id: 'lesson-1',
          lessonKey: 'LSN-1001',
          title: 'Greetings',
          status: 'PUBLISHED',
          sectionTitle: 'Basics',
          courseTitle: 'Arabic 1',
          connectionTypes: ['WORD', 'CONVERSATION'],
        }],
      ];
      let selectIndex = 0;
      type DetailQueryBuilder = {
        from: (...args: unknown[]) => DetailQueryBuilder;
        leftJoin: (...args: unknown[]) => DetailQueryBuilder;
        where: (...args: unknown[]) => DetailQueryBuilder;
        limit: (...args: unknown[]) => Promise<Record<string, unknown>[]>;
        orderBy: (...args: unknown[]) => Promise<Record<string, unknown>[]>;
      };

      const mockExecutor = {
        select: vi.fn(() => {
          const index = selectIndex++;
          let builder: DetailQueryBuilder;
          builder = {
            from: () => builder,
            leftJoin: () => builder,
            where: () => builder,
            limit: async () => queryResults[index] as Record<string, unknown>[],
            orderBy: async () => queryResults[index] as Record<string, unknown>[],
          };
          return builder;
        }),
      } as unknown as Executor;

      await expect(
        ArabicEntityRepository.findDetailedById('entity-1', mockExecutor),
      ).resolves.toMatchObject({
        linkedWords: [{ id: 'word-1', wordKey: 'W-2001' }],
        linkedSentences: [{ id: 'sentence-1', sentenceKey: 'SNT-1001' }],
        lessonUsageCount: 1,
        linkedLessons: [{
          id: 'lesson-1',
          lessonKey: 'LSN-1001',
          connectionTypes: ['WORD', 'CONVERSATION'],
        }],
      });
    });
  });

  it('throws ConflictError if an entity with the same normalizedText already exists', async () => {
    const mockExecutor = {
      execute: vi.fn().mockResolvedValue({ rows: [] }),
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([
              {
                id: '1',
                entityKey: 'AE-1024',
                arabicText: 'مرحبا',
                normalizedText: 'مرحبا',
              },
            ]),
          }),
        }),
      }),
    } as unknown as Tx;

    await expect(
      ArabicEntityRepository.create(
        {
          arabicText: 'مَرْحَبًا', // Normalizes to مرحبا
        },
        mockExecutor,
      ),
    ).rejects.toThrow(ConflictError);
  });

  it('serializes generated entity keys before inserting', async () => {
    const calls: string[] = [];
    const mockExecutor = {
      execute: vi.fn().mockImplementation(async () => {
        calls.push('execute');
        return { rows: [] };
      }),
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([]),
          }),
        }),
      }),
      insert: vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          returning: vi.fn().mockImplementation(async () => {
            calls.push('insert');
            return [{ id: 'entity-1', entityKey: 'AE-1001' }];
          }),
        }),
      }),
    } as unknown as Tx;

    await ArabicEntityRepository.create({ arabicText: 'مرحبا' }, mockExecutor);

    expect(calls[0]).toBe('execute');
    expect(calls.indexOf('insert')).toBeGreaterThan(0);
    expect(calls.indexOf('insert')).toBeLessThan(calls.lastIndexOf('execute'));
  });

  it('retries generated keys after a concurrent unique-key collision', async () => {
    let insertAttempts = 0;
    const mockExecutor = {
      execute: vi.fn().mockImplementation(async (query) => {
        const text = query?.queryChunks ? query.queryChunks.join('') : '';
        return text.includes('MAX(')
          ? { rows: [{ max_num: 1000 }] }
          : { rows: [] };
      }),
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([]),
          }),
        }),
      }),
      insert: vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          returning: vi.fn().mockImplementation(async () => {
            insertAttempts += 1;
            if (insertAttempts === 1) {
              throw {
                code: '23505',
                constraint: 'ArabicEntity_entityKey_unique',
              };
            }
            return [{ id: 'entity-1', entityKey: 'AE-1002' }];
          }),
        }),
      }),
    } as unknown as Tx;

    await expect(
      ArabicEntityRepository.create({ arabicText: 'مرحبا' }, mockExecutor),
    ).resolves.toMatchObject({ entityKey: 'AE-1002' });
    expect(insertAttempts).toBe(2);
  });

  it('throws ConflictError if database throws unique violation on normalizedText', async () => {
    const mockExecutor = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([]),
          }),
        }),
      }),
      execute: vi.fn().mockImplementation(async (q) => {
        const text = q?.queryChunks ? q.queryChunks.join('') : '';
        if (text.includes('MAX(')) {
          return { rows: [{ max_num: 1024 }] };
        }
        return { rows: [] };
      }),
      insert: vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          returning: vi.fn().mockRejectedValue({
            code: '23505',
            constraint: 'ArabicEntity_normalizedText_unique',
          }),
        }),
      }),
    } as unknown as Tx;

    await expect(
      ArabicEntityRepository.create(
        {
          arabicText: 'مرحبا',
        },
        mockExecutor,
      ),
    ).rejects.toThrow(ConflictError);
  });
});
