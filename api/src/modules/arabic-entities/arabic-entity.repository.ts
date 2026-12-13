import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { v7 as randomUUIDv7 } from 'uuid';
import { ConflictError, NotFoundError } from '../../common/errors/app-error.js';
import { escapeLike } from '../../common/utils/escape-like.util.js';
import { generateNextSequentialKey } from '../../common/utils/key-generator.util.js';
import { normalizeArabicText } from '../../common/utils/normalize-arabic.util.js';
import { db, type Executor, type Tx } from '../../database/db.js';
import type { ContentStatus } from '../../database/drizzle/enums.js';
import * as schema from '../../database/drizzle/schema.js';
import type { ListArabicEntityQuery } from './arabic-entity.schemas.js';

const detailedArabicEntitySelection = {
  id: schema.arabicEntity.id,
  entityKey: schema.arabicEntity.entityKey,
  arabicText: schema.arabicEntity.arabicText,
  normalizedText: schema.arabicEntity.normalizedText,
  audioUrl: schema.arabicEntity.audioUrl,
  hasDefaultAudio: sql<boolean>`EXISTS (
    SELECT 1 FROM ${schema.arabicEntityAudio}
    WHERE ${schema.arabicEntityAudio.entityId} = ${schema.arabicEntity.id}
      AND ${schema.arabicEntityAudio.variant} = 'DEFAULT'
  ) OR (${schema.arabicEntity.audioUrl} IS NOT NULL AND ${schema.arabicEntity.audioUrl} <> '')`,
  pronunciationBangla: sql<string>`COALESCE("ArabicEntity"."pronunciationBangla", '')`,
  pronunciationEnglish: sql<string>`COALESCE("ArabicEntity"."pronunciationEnglish", '')`,
  meaningBangla: sql<string>`COALESCE("ArabicEntity"."meaningBangla", (SELECT "meaningBn" FROM "Word" WHERE "Word"."entityId" = "ArabicEntity"."id" LIMIT 1), (SELECT "meaningBn" FROM "Sentence" WHERE "Sentence"."entityId" = "ArabicEntity"."id" LIMIT 1), '')`,
  meaningEnglish: sql<string>`COALESCE("ArabicEntity"."meaningEnglish", (SELECT "meaningEn" FROM "Word" WHERE "Word"."entityId" = "ArabicEntity"."id" LIMIT 1), (SELECT "meaningEn" FROM "Sentence" WHERE "Sentence"."entityId" = "ArabicEntity"."id" LIMIT 1), '')`,
  status: schema.arabicEntity.status,
  rejectionReason: schema.arabicEntity.rejectionReason,
  createdById: schema.arabicEntity.createdById,
  createdBy: sql<string>`COALESCE((SELECT "fullName" FROM "User" WHERE "User"."id" = "ArabicEntity"."createdById"), 'Content Admin')`,
  createdAt: schema.arabicEntity.createdAt,
  updatedAt: schema.arabicEntity.updatedAt,
  wordUsageCount: sql<number>`(SELECT COUNT(*)::int FROM "Word" WHERE "Word"."entityId" = "ArabicEntity"."id")`,
  sentenceUsageCount: sql<number>`(SELECT COUNT(*)::int FROM "Sentence" WHERE "Sentence"."entityId" = "ArabicEntity"."id")`,
  conversationUsageCount: sql<number>`(SELECT COUNT(*)::int FROM "ConversationTurn" ct JOIN "Sentence" s ON s."id" = ct."sentenceId" WHERE s."entityId" = "ArabicEntity"."id")`,
  hasAudio: sql<boolean>`EXISTS (SELECT 1 FROM "ArabicEntityAudio" aea WHERE aea."entityId" = "ArabicEntity"."id") OR ("ArabicEntity"."audioUrl" IS NOT NULL AND "ArabicEntity"."audioUrl" != '')`,
};

export const ArabicEntityRepository = {
  /** normalizedText আগে থেকেই normalize করা হতে হবে */
  async findByNormalizedText(
    normalizedText: string,
    ex: Executor = db,
  ): Promise<typeof schema.arabicEntity.$inferSelect | null> {
    const [row] = await ex
      .select()
      .from(schema.arabicEntity)
      .where(eq(schema.arabicEntity.normalizedText, normalizedText))
      .limit(1);
    return row ?? null;
  },

  async findById(id: string, ex: Executor = db) {
    const [row] = await ex
      .select()
      .from(schema.arabicEntity)
      .where(eq(schema.arabicEntity.id, id))
      .limit(1);
    return row ?? null;
  },

  async findByEntityKey(entityKey: string, ex: Executor = db) {
    const [row] = await ex
      .select()
      .from(schema.arabicEntity)
      .where(eq(schema.arabicEntity.entityKey, entityKey))
      .limit(1);
    return row ?? null;
  },

  async generateNextEntityKey(ex: Tx, offset = 0): Promise<string> {
    return generateNextSequentialKey(
      'ArabicEntity',
      'entityKey',
      'AE-',
      1000,
      ex,
      offset,
    );
  },

  async list(query: ListArabicEntityQuery, ex: Executor = db) {
    const conditions: SQL[] = [];
    if (query.status) {
      conditions.push(eq(schema.arabicEntity.status, query.status as ContentStatus));
    }
    if (query.audio) {
      const hasAudio = sql<boolean>`(
        EXISTS (SELECT 1 FROM ${schema.arabicEntityAudio}
          WHERE ${schema.arabicEntityAudio.entityId} = ${schema.arabicEntity.id})
        OR (${schema.arabicEntity.audioUrl} IS NOT NULL AND ${schema.arabicEntity.audioUrl} <> '')
      )`;
      conditions.push(query.audio === 'with' ? hasAudio : sql<boolean>`NOT (${hasAudio})`);
    }

    if (query.missing?.length) {
      const missingColumns = {
        meaningEnglish: schema.arabicEntity.meaningEnglish,
        meaningBangla: schema.arabicEntity.meaningBangla,
        pronunciationEnglish: schema.arabicEntity.pronunciationEnglish,
        pronunciationBangla: schema.arabicEntity.pronunciationBangla,
      };
      conditions.push(
        or(
          ...query.missing.map(
            (field) =>
              sql<boolean>`(${missingColumns[field]} IS NULL OR BTRIM(${missingColumns[field]}) = '')`,
          ),
        )!,
      );
    }

    if (query.search) {
      const escaped = `%${escapeLike(query.search)}%`;
      const normalizedSearch = `%${escapeLike(normalizeArabicText(query.search))}%`;
      conditions.push(
        or(
          ilike(schema.arabicEntity.arabicText, escaped),
          ilike(schema.arabicEntity.normalizedText, normalizedSearch),
          ilike(schema.arabicEntity.entityKey, escaped),
          ilike(schema.arabicEntity.pronunciationEnglish, escaped),
          ilike(schema.arabicEntity.pronunciationBangla, escaped),
          ilike(schema.arabicEntity.meaningEnglish, escaped),
          ilike(schema.arabicEntity.meaningBangla, escaped),
        )!,
      );
    }

    const where = conditions.length ? and(...conditions) : undefined;

    const [totalRow] = await ex
      .select({ total: count() })
      .from(schema.arabicEntity)
      .where(where);

    const total = Number(totalRow?.total ?? 0);
    const offset = (query.page - 1) * query.limit;

    const rows = await ex
      .select(detailedArabicEntitySelection)
      .from(schema.arabicEntity)
      .where(where)
      .orderBy(desc(schema.arabicEntity.createdAt))
      .limit(query.limit)
      .offset(offset);

    return { items: rows, total };
  },

  async findDetailedById(idOrKey: string, ex: Executor = db) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrKey);
    const filter = isUuid
      ? eq(schema.arabicEntity.id, idOrKey)
      : eq(schema.arabicEntity.entityKey, idOrKey);

    const [row] = await ex
      .select(detailedArabicEntitySelection)
      .from(schema.arabicEntity)
      .where(filter)
      .limit(1);

    if (!row) return null;

    const [linkedWords, linkedSentences, linkedLessons] = await Promise.all([
      ex
        .select({
          id: schema.word.id,
          wordKey: schema.word.wordKey,
          meaningEn: schema.word.meaningEn,
          meaningBn: schema.word.meaningBn,
        })
        .from(schema.word)
        .where(eq(schema.word.entityId, row.id))
        .orderBy(asc(schema.word.wordKey)),
      ex
        .select({
          id: schema.sentence.id,
          sentenceKey: schema.sentence.sentenceKey,
          meaningEn: schema.sentence.meaningEn,
          meaningBn: schema.sentence.meaningBn,
          sentenceType: schema.sentence.sentenceType,
        })
        .from(schema.sentence)
        .where(eq(schema.sentence.entityId, row.id))
        .orderBy(asc(schema.sentence.sentenceKey)),
      ex
        .select({
          id: schema.lesson.id,
          lessonKey: schema.lesson.lessonKey,
          title: schema.lesson.title,
          status: schema.lesson.status,
          sectionTitle: schema.section.title,
          courseTitle: schema.course.title,
          connectionTypes: sql<string[]>`ARRAY_REMOVE(ARRAY[
            CASE WHEN EXISTS (
              SELECT 1 FROM "LessonContentItem" lci
              JOIN "Word" w ON w."id" = lci."wordId"
              WHERE lci."lessonId" = "Lesson"."id"
                AND w."entityId" = ${row.id}
            ) THEN 'WORD' END,
            CASE WHEN EXISTS (
              SELECT 1 FROM "LessonContentItem" lci
              JOIN "Sentence" s ON s."id" = lci."sentenceId"
              WHERE lci."lessonId" = "Lesson"."id"
                AND s."entityId" = ${row.id}
            ) THEN 'SENTENCE' END,
            CASE WHEN EXISTS (
              SELECT 1 FROM "LessonContentItem" lci
              JOIN "Conversation" c ON c."id" = lci."conversationId"
              JOIN "ConversationTurn" ct ON ct."conversationId" = c."id"
              JOIN "Sentence" s ON s."id" = ct."sentenceId"
              WHERE lci."lessonId" = "Lesson"."id"
                AND s."entityId" = ${row.id}
            ) THEN 'CONVERSATION' END
          ], NULL)`,
        })
        .from(schema.lesson)
        .leftJoin(schema.section, eq(schema.section.id, schema.lesson.sectionId))
        .leftJoin(schema.course, eq(schema.course.id, schema.section.courseId))
        .where(sql`(
          EXISTS (
            SELECT 1 FROM "LessonContentItem" lci
            JOIN "Word" w ON w."id" = lci."wordId"
            WHERE lci."lessonId" = "Lesson"."id"
              AND w."entityId" = ${row.id}
          )
          OR EXISTS (
            SELECT 1 FROM "LessonContentItem" lci
            JOIN "Sentence" s ON s."id" = lci."sentenceId"
            WHERE lci."lessonId" = "Lesson"."id"
              AND s."entityId" = ${row.id}
          )
          OR EXISTS (
            SELECT 1 FROM "LessonContentItem" lci
            JOIN "Conversation" c ON c."id" = lci."conversationId"
            JOIN "ConversationTurn" ct ON ct."conversationId" = c."id"
            JOIN "Sentence" s ON s."id" = ct."sentenceId"
            WHERE lci."lessonId" = "Lesson"."id"
              AND s."entityId" = ${row.id}
          )
        )`)
        .orderBy(asc(schema.lesson.lessonKey)),
    ]);

    return {
      ...row,
      lessonUsageCount: linkedLessons.length,
      linkedWords,
      linkedSentences,
      linkedLessons,
    };
  },

  async create(
    d: {
      entityKey?: string;
      arabicText: string;
      audioUrl?: string;
      meaningBangla?: string;
      meaningEnglish?: string;
      createdById?: string;
      pronunciationBangla?: string;
      pronunciationEnglish?: string;
      status?: (typeof schema.arabicEntity.$inferSelect)['status'];
      rejectionReason?: string;
    },
    ex?: Tx,
  ): Promise<typeof schema.arabicEntity.$inferSelect> {
    if (!ex) {
      // Key retries must see entities committed while waiting for the advisory lock.
      return db.transaction((tx) => this.create(d, tx), {
        isolationLevel: 'read committed',
      });
    }

    await ex.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext('arabic-entity-create'))`,
    );

    const normalizedText = normalizeArabicText(d.arabicText);
    const existing = await this.findByNormalizedText(normalizedText, ex);
    if (existing) {
      throw new ConflictError(
        `Arabic entity with normalized text "${normalizedText}" already exists (entityKey: ${existing.entityKey})`,
      );
    }

    const maxAttempts = d.entityKey ? 1 : 10;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const savepoint = `arabic_entity_create_${attempt}`;
      await ex.execute(sql.raw(`SAVEPOINT ${savepoint}`));

      let row: typeof schema.arabicEntity.$inferSelect;
      try {
        const entityKey =
          d.entityKey ?? (await this.generateNextEntityKey(ex, attempt));
        [row] = await ex
          .insert(schema.arabicEntity)
          .values({
            id: randomUUIDv7(),
            entityKey,
            arabicText: d.arabicText,
            normalizedText,
            meaningBangla: d.meaningBangla,
            meaningEnglish: d.meaningEnglish,
            audioUrl: d.audioUrl,
            pronunciationBangla: d.pronunciationBangla ?? '',
            pronunciationEnglish: d.pronunciationEnglish ?? '',
            status: d.status ?? 'DRAFT',
            rejectionReason: d.rejectionReason,
            createdById: d.createdById,
          })
          .returning();
      } catch (err: unknown) {
        await ex.execute(sql.raw(`ROLLBACK TO SAVEPOINT ${savepoint}`));
        await ex.execute(sql.raw(`RELEASE SAVEPOINT ${savepoint}`));

        const pgErr = err as { code?: string; constraint?: string };
        if (pgErr?.code === '23505' && pgErr?.constraint?.includes('normalizedText')) {
          throw new ConflictError(
            `Arabic entity with normalized text "${normalizedText}" already exists`,
          );
        }
        if (
          !d.entityKey &&
          pgErr?.code === '23505' &&
          pgErr?.constraint?.includes('entityKey') &&
          attempt + 1 < maxAttempts
        ) {
          continue;
        }
        if (!d.entityKey && pgErr?.code === '23505' && pgErr?.constraint?.includes('entityKey')) {
          throw new ConflictError(
            'Could not reserve a unique Arabic entity key after multiple attempts.',
          );
        }
        throw err;
      }

      await ex.execute(sql.raw(`RELEASE SAVEPOINT ${savepoint}`));
      return row;
    }

    throw new ConflictError(
      'Could not reserve a unique Arabic entity key after multiple attempts.',
    );
  },

  async update(
    id: string,
    d: {
      arabicText?: string;
      meaningBangla?: string;
      meaningEnglish?: string;
      pronunciationBangla?: string;
      pronunciationEnglish?: string;
      audioUrl?: string | null;
      status?: (typeof schema.arabicEntity.$inferSelect)['status'];
      rejectionReason?: string | null;
    },
    ex: Executor = db,
  ) {
    const updateData: Record<string, unknown> = {
      ...d,
      updatedAt: new Date(),
    };

    if (d.arabicText) {
      updateData.normalizedText = normalizeArabicText(d.arabicText);
    }

    const [row] = await ex
      .update(schema.arabicEntity)
      .set(updateData)
      .where(eq(schema.arabicEntity.id, id))
      .returning();

    return row ?? null;
  },

  async updatePronunciation(
    id: string,
    d: {
      pronunciationBangla: string;
      pronunciationEnglish: string;
      meaningBangla?: string;
      meaningEnglish?: string;
    },
    ex: Executor = db,
  ) {
    await ex
      .update(schema.arabicEntity)
      .set({ ...d, updatedAt: new Date() })
      .where(eq(schema.arabicEntity.id, id));
  },

  async updateBanglaPronunciation(
    id: string,
    pronunciationBangla: string,
    ex: Executor = db,
  ) {
    await ex
      .update(schema.arabicEntity)
      .set({ pronunciationBangla, updatedAt: new Date() })
      .where(eq(schema.arabicEntity.id, id));
  },

  async delete(id: string, ex: Executor = db) {
    // Check if referenced by Word
    const [word] = await ex
      .select({ id: schema.word.id })
      .from(schema.word)
      .where(eq(schema.word.entityId, id))
      .limit(1);

    if (word) {
      throw new ConflictError(
        'Cannot delete Arabic entity because it is referenced by one or more Words.',
      );
    }

    // Check if referenced by Sentence
    const [sentence] = await ex
      .select({ id: schema.sentence.id })
      .from(schema.sentence)
      .where(eq(schema.sentence.entityId, id))
      .limit(1);

    if (sentence) {
      throw new ConflictError(
        'Cannot delete Arabic entity because it is referenced by one or more Sentences.',
      );
    }

    const [deleted] = await ex
      .delete(schema.arabicEntity)
      .where(eq(schema.arabicEntity.id, id))
      .returning();

    return deleted ?? null;
  },
};

export type ArabicEntityRepository = typeof ArabicEntityRepository;
