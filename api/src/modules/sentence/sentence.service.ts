import { v7 as randomUUIDv7 } from 'uuid';
import { DEFAULT_CATEGORY } from '../../common/constants/category.constant.js';
import { ConflictError, NotFoundError } from '../../common/errors/app-error.js';
import { paginated } from '../../common/http/response.js';
import { isUniqueViolation } from '../../common/utils/db-error.util.js';
import {
  isArabicText,
  normalizeArabicText,
} from '../../common/utils/normalize-arabic.util.js';
import { withTransaction } from '../../database/db.js';
import {
  ContentStatus,
  DifficultyLevel,
  SentenceType,
} from '../../database/drizzle/enums.js';
import { ArabicEntityRepository } from '../arabic-entities/arabic-entity.repository.js';
import {
  defaultContentStatus,
  resolveStatusChange,
} from '../../common/utils/content-workflow.util.js';
import type { UpdateStatusInput } from '../../common/schemas.js';
import type { RequestUser } from '../auth/auth.types.js';
import { AiService } from '../ai/ai.service.js';
import { enqueueMissingEntityAudio } from '../arabic-entities/entity-audio.queue.js';
import { sentenceQueue } from './sentence.queue.js';
import { SentenceRepository } from './sentence.repository.js';
import { WordRepository } from '../words/word.repository.js';
import type {
  CreateSentenceInput,
  ListSentenceQuery,
  UpdateSentenceInput,
} from './sentence.schemas.js';

type WordLink = { wordId: string; position: number };

async function enqueueRelatedEntityAudio(
  sentenceEntityId: string,
  relatedWordId: string,
) {
  await enqueueMissingEntityAudio(sentenceEntityId);
  const word = await WordRepository.findById(relatedWordId);
  if (word) await enqueueMissingEntityAudio(word.entityId);
}

export interface SentenceAiOptions {
  sentenceType?: SentenceType;
  linkWords?: boolean;
  relatedWordId?: string;
}

type SentenceGenerationBatchResult =
  | {
      query: string;
      success: true;
      sentenceId: string;
      jobId: string | null;
      queued: boolean;
    }
  | { query: string; success: false; error: string };

function replaceWords(sentenceId: string, words: WordLink[]) {
  return (async () => {
    const existing = await SentenceRepository.findById(sentenceId);
    const existingWordIds = new Set(existing?.words.map((word) => word.wordId));
    const newlyLinkedWordIds = words
      .filter((word) => !existingWordIds.has(word.wordId))
      .map((word) => word.wordId);
    const updated = await withTransaction(async (tx) => {
      await SentenceRepository.replaceWords(sentenceId, words, tx);
      return SentenceRepository.findById(sentenceId, tx);
    });

    if (updated && newlyLinkedWordIds.length > 0) {
      await enqueueMissingEntityAudio(updated.entityId);
      const linkedWords = await Promise.all(
        newlyLinkedWordIds.map((wordId) => WordRepository.findById(wordId)),
      );
      await Promise.all(
        linkedWords
          .filter((word): word is NonNullable<typeof word> => word !== null)
          .map((word) => enqueueMissingEntityAudio(word.entityId)),
      );
    }

    return updated;
  })();
}

export const SentenceService = {
  async list(q: ListSentenceQuery, forcedType?: SentenceType) {
    const sentenceType = forcedType ?? q.sentenceType ?? q.type;
    const { items, total } = await SentenceRepository.list({
      ...q,
      sentenceType,
    });
    return paginated(items, q.page, q.limit, total);
  },

  async listShort(q: ListSentenceQuery) {
    return SentenceService.list(q, SentenceType.SHORT);
  },

  async listLong(q: ListSentenceQuery) {
    return SentenceService.list(q, SentenceType.LONG);
  },

  async getById(id: string) {
    const sentence = await SentenceRepository.findById(id);
    if (!sentence) throw new NotFoundError('Sentence not found');
    return sentence;
  },

  async create(
    dto: CreateSentenceInput,
    actor: RequestUser,
    forcedType?: SentenceType,
  ) {
    const { text, audioUrl, words, ...fields } = dto;
    const sentenceType =
      forcedType ?? fields.sentenceType ?? SentenceType.LONG;

    let entity = await ArabicEntityRepository.findByNormalizedText(
      normalizeArabicText(text),
    );
    if (entity) {
      if (await SentenceRepository.findByEntityId(entity.id))
        throw new ConflictError(
          'A sentence already exists for this Arabic text',
        );
    } else {
      entity = await ArabicEntityRepository.create({
        arabicText: text,
        audioUrl,
        status: defaultContentStatus(actor.role),
        createdById: actor.userId,
      });
    }

    let attempts = 0;
    let sentence = null;
    while (attempts < 5) {
      try {
        sentence = await withTransaction(async (tx) => {
          const sentenceKey = await SentenceRepository.generateNextSentenceKey(
            tx,
            attempts,
          );
          return SentenceRepository.insert(
            {
              id: randomUUIDv7(),
              sentenceKey,
              entityId: entity.id,
              ...fields,
              sentenceType,
              difficulty: fields.difficulty ?? DifficultyLevel.BEGINNER,
              status: defaultContentStatus(actor.role),
              createdById: actor.userId,
            },
            tx,
          );
        });
        break;
      } catch (err: unknown) {
        const pgErr = err as { code?: string; constraint?: string };
        if (
          pgErr?.code === '23505' &&
          pgErr?.constraint?.includes('sentenceKey')
        ) {
          attempts++;
          continue;
        }
        throw err;
      }
    }
    if (!sentence)
      throw new Error('Failed to generate unique sentenceKey after 5 attempts');
    const created = await (words?.length
      ? replaceWords(sentence.id, words)
      : SentenceRepository.findById(sentence.id));
    if (fields.relatedWordId) {
      await enqueueRelatedEntityAudio(entity.id, fields.relatedWordId);
    }
    return created;
  },

  async createShort(dto: CreateSentenceInput, actor: RequestUser) {
    return SentenceService.create(dto, actor, SentenceType.SHORT);
  },

  async createLong(dto: CreateSentenceInput, actor: RequestUser) {
    return SentenceService.create(dto, actor, SentenceType.LONG);
  },

  async changeStatus(id: string, dto: UpdateStatusInput, actor: RequestUser) {
    return withTransaction(async (tx) => {
      const sentence = await SentenceRepository.lockById(id, tx);
      if (!sentence) throw new NotFoundError('Sentence not found');
      const next = resolveStatusChange({
        from: sentence.status,
        to: dto.status,
        role: actor.role,
        rejectionReason: dto.rejectionReason,
      });
      await SentenceRepository.update(id, next, tx);
      return SentenceRepository.findById(id, tx);
    });
  },

  async update(id: string, dto: UpdateSentenceInput) {
    const existing = await SentenceService.getById(id);
    // TODO: text/audioUrl আসলে entity-র field; আগের কোডেও ignore হত
    const { words, text: _t, audioUrl: _a, ...rest } = dto;
    if (
      words &&
      existing.relatedWordId &&
      !words.some((word) => word.wordId === existing.relatedWordId)
    ) {
      rest.relatedWordId = null;
    }
    await SentenceRepository.update(id, {
      ...rest,
      updatedAt: new Date(),
    });
    const result = words
      ? await replaceWords(id, words)
      : await SentenceRepository.findById(id);
    if (
      typeof rest.relatedWordId === 'string' &&
      rest.relatedWordId !== existing.relatedWordId
    ) {
      await enqueueRelatedEntityAudio(existing.entityId, rest.relatedWordId);
    }
    return result;
  },

  async remove(id: string) {
    await SentenceService.getById(id);
    await withTransaction(async (tx) => {
      await SentenceRepository.replaceWords(id, [], tx);
      await SentenceRepository.delete(id, tx);
    });
  },

  async generateWithAi(
    rawText: string,
    actor: Pick<RequestUser, 'userId' | 'role'>,
    typeOrOptions: SentenceType | SentenceAiOptions = SentenceType.LONG,
  ) {
    const opts: SentenceAiOptions =
      typeof typeOrOptions === 'string'
        ? { sentenceType: typeOrOptions }
        : typeOrOptions;
    const sentenceType = opts.sentenceType ?? SentenceType.LONG;
    const linkWords = opts.linkWords ?? false;
    const relatedWordId = opts.relatedWordId;

    if (!isArabicText(rawText)) {
      throw new ConflictError('Only Arabic text can be generated with AI');
    }
    const text = rawText.trim();
    const normalizedText = normalizeArabicText(text);

    const queueSentenceJobIfNeeded = async (
      existingSentence: NonNullable<
        Awaited<ReturnType<typeof SentenceRepository.findByEntityId>>
      >,
    ) => {
      let current = existingSentence;
      const needsPatch =
        current.sentenceType !== sentenceType ||
        (relatedWordId !== undefined && current.relatedWordId !== relatedWordId);
      if (needsPatch) {
        current =
          (await SentenceRepository.update(current.id, {
            sentenceType,
            ...(relatedWordId !== undefined ? { relatedWordId } : {}),
            updatedAt: new Date(),
          })) ?? current;
      }

      const isMissingContent =
        !current.meaningBn ||
        !current.meaningEn ||
        current.meaningBn.trim() === '' ||
        current.meaningEn.trim() === '';

      if (isMissingContent) {
        const existingJob = await sentenceQueue.getJob(current.id);
        if (!existingJob) {
          await sentenceQueue.add(
            'process-sentence',
            {
              sentenceId: current.id,
              arabicText: text,
              createdById: actor.userId,
              createdByRole: actor.role,
              linkWords,
            },
            { jobId: current.id },
          );
        } else {
          const state = await existingJob.getState();
          if (state === 'failed') {
            try {
              await existingJob.remove();
            } catch (err: unknown) {
              const error = err as Error;
              if (!error?.message?.includes('locked')) throw err;
            }
            await sentenceQueue.add(
              'process-sentence',
              {
                sentenceId: current.id,
                arabicText: text,
                createdById: actor.userId,
                createdByRole: actor.role,
                linkWords,
              },
              { jobId: current.id },
            );
          }
        }
      } else if (linkWords) {
        await sentenceQueue.add('resync-sentence-words', {
          sentenceId: current.id,
          arabicText: text,
        });
      }
      if (relatedWordId !== undefined) {
        await enqueueRelatedEntityAudio(current.entityId, relatedWordId);
      }
      return (await SentenceRepository.findById(current.id)) ?? current;
    };

    let entity =
      await ArabicEntityRepository.findByNormalizedText(normalizedText);
    if (entity) {
      const existing = await SentenceRepository.findByEntityId(entity.id);
      if (existing) return queueSentenceJobIfNeeded(existing);
    } else {
      try {
        entity = await ArabicEntityRepository.create({
          arabicText: text,
          status: defaultContentStatus(actor.role),
          createdById: actor.userId,
        });
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        entity =
          await ArabicEntityRepository.findByNormalizedText(normalizedText);
        if (!entity) throw error;

        const existing = await SentenceRepository.findByEntityId(entity.id);
        if (existing) return queueSentenceJobIfNeeded(existing);
      }
    }

    const blank = '';
    let attempts = 0;
    let sentence = null;
    while (attempts < 5) {
      try {
        sentence = await withTransaction(async (tx) => {
          const sentenceKey = await SentenceRepository.generateNextSentenceKey(
            tx,
            attempts,
          );
          return SentenceRepository.insert(
            {
              id: randomUUIDv7(),
              sentenceKey,
              entityId: entity.id,
              meaningEn: blank,
              meaningBn: blank,
              whenToUseEn: blank,
              whenToUseBn: blank,
              pronunciationEn: blank,
              pronunciationBn: blank,
              feminineEn: blank,
              feminineBn: blank,
              sentenceType,
              relatedWordId: relatedWordId ?? null,
              category: DEFAULT_CATEGORY,
              difficulty: DifficultyLevel.BEGINNER,
              status: defaultContentStatus(actor.role),
              createdById: actor.userId,
            },
            tx,
          );
        });
        break;
      } catch (err: unknown) {
        const pgErr = err as { code?: string; constraint?: string };
        if (
          pgErr?.code === '23505' &&
          pgErr?.constraint?.includes('sentenceKey')
        ) {
          attempts++;
          continue;
        }
        throw err;
      }
    }
    if (!sentence)
      throw new Error('Failed to generate unique sentenceKey after 5 attempts');
    await sentenceQueue.add(
      'process-sentence',
      {
        sentenceId: sentence.id,
        arabicText: text,
        createdById: actor.userId,
        createdByRole: actor.role,
        linkWords,
      },
      { jobId: sentence.id },
    );
    if (relatedWordId !== undefined) {
      await enqueueRelatedEntityAudio(entity.id, relatedWordId);
    }
    return (await SentenceRepository.findById(sentence.id)) ?? sentence;
  },

  async generateExamplesFromWord(
    wordId: string,
    actor: Pick<RequestUser, 'userId' | 'role'>,
  ) {
    const word = await WordRepository.findDetailedById(wordId);
    if (!word) throw new NotFoundError('Word not found');

    const examples = await AiService.generateWordSentenceExamples({
      arabicText: word.arabicText,
      meaningEn: word.meaningEn,
      meaningBn: word.meaningBn,
    });

    const sentences = [];
    for (const text of examples) {
      sentences.push(
        await SentenceService.generateWithAi(text, actor, {
          relatedWordId: wordId,
          sentenceType: SentenceType.LONG,
        }),
      );
    }
    return sentences;
  },

  async queueExamplesFromWord(
    wordId: string,
    actor: Pick<RequestUser, 'userId' | 'role'>,
  ) {
    const word = await WordRepository.findDetailedById(wordId);
    if (!word) throw new NotFoundError('Word not found');

    await enqueueMissingEntityAudio(word.entityId);
    const job = await sentenceQueue.add(
      'generate-sentences-from-word',
      {
        wordId,
        actor: { userId: actor.userId, role: actor.role },
      },
      { jobId: randomUUIDv7() },
    );
    return { jobId: job.id!, queued: true };
  },

  async resolveWithAi(
    rawText: string,
    actor: RequestUser,
    options: SentenceAiOptions = {},
  ) {
    if (!isArabicText(rawText)) {
      throw new ConflictError('Only Arabic text can be generated with AI');
    }
    const text = rawText.trim();
    const entity = await ArabicEntityRepository.findByNormalizedText(
      normalizeArabicText(text),
    );
    const existing = entity
      ? await SentenceRepository.findByEntityId(entity.id)
      : null;
    const sentence = await SentenceService.generateWithAi(
      text,
      actor,
      options,
    );

    return { sentence, createdViaAi: !existing };
  },

  async generateShortWithAi(
    rawText: string,
    actor: RequestUser,
    options?: Omit<SentenceAiOptions, 'sentenceType'>,
  ) {
    return SentenceService.generateWithAi(rawText, actor, {
      ...options,
      sentenceType: SentenceType.SHORT,
    });
  },

  async generateLongWithAi(
    rawText: string,
    actor: RequestUser,
    options?: Omit<SentenceAiOptions, 'sentenceType'>,
  ) {
    return SentenceService.generateWithAi(rawText, actor, {
      ...options,
      sentenceType: SentenceType.LONG,
    });
  },

  async generateManyWithAi(
    queries: string[],
    actor: RequestUser,
    typeOrOptions: SentenceType | SentenceAiOptions = SentenceType.LONG,
  ) {
    const results: SentenceGenerationBatchResult[] = [];
    const processQuery = async (
      query: string,
    ): Promise<SentenceGenerationBatchResult> => {
      try {
        const sentence = await SentenceService.generateWithAi(
          query,
          actor,
          typeOrOptions,
        );
        const job = await sentenceQueue.getJob(sentence.id);
        return {
          query,
          success: true as const,
          sentenceId: sentence.id,
          jobId: job?.id ?? null,
          queued: Boolean(job),
        };
      } catch (error) {
        return {
          query,
          success: false as const,
          error: error instanceof Error ? error.message : String(error),
        };
      }
    };

    const BATCH_SIZE = 3;
    for (let i = 0; i < queries.length; i += BATCH_SIZE) {
      const chunk = queries.slice(i, i + BATCH_SIZE);
      const chunkResults = await Promise.all(chunk.map(processQuery));
      results.push(...chunkResults);
    }
    return results;
  },

  async generateManyShortWithAi(
    queries: string[],
    actor: RequestUser,
    options?: Omit<SentenceAiOptions, 'sentenceType'>,
  ) {
    return SentenceService.generateManyWithAi(queries, actor, {
      ...options,
      sentenceType: SentenceType.SHORT,
    });
  },

  async generateManyLongWithAi(
    queries: string[],
    actor: RequestUser,
    options?: Omit<SentenceAiOptions, 'sentenceType'>,
  ) {
    return SentenceService.generateManyWithAi(queries, actor, {
      ...options,
      sentenceType: SentenceType.LONG,
    });
  },

  async getAiJobStatus(jobId: string) {
    const job = await sentenceQueue.getJob(jobId);
    if (!job) throw new NotFoundError('AI sentence-generation job not found');

    return {
      jobId: job.id,
      sentenceId: job.data.sentenceId,
      arabicText: job.data.arabicText,
      state: await job.getState(),
      attemptsMade: job.attemptsMade,
      maxAttempts: job.opts.attempts ?? 1,
      failedReason: job.failedReason || null,
    };
  },

  async getWordSentenceBatchJobStatus(jobId: string) {
    const job = await sentenceQueue.getJob(jobId);
    if (!job || job.name !== 'generate-sentences-from-word') {
      throw new NotFoundError('Word sentence-generation job not found');
    }

    const queueState = await job.getState();
    let state = queueState;
    let failedReason = job.failedReason || null;
    let sentenceIds: string[] = [];

    if (queueState === 'completed') {
      const result = job.returnvalue as { sentenceIds?: unknown } | null;
      if (
        !result ||
        !Array.isArray(result.sentenceIds) ||
        result.sentenceIds.length !== 2 ||
        !result.sentenceIds.every((id): id is string => typeof id === 'string')
      ) {
        state = 'failed';
        failedReason = 'The batch job did not return two sentence IDs.';
      } else {
        sentenceIds = result.sentenceIds;
        const childStates = await Promise.all(
          sentenceIds.map(async (sentenceId) => {
            const childJob = await sentenceQueue.getJob(sentenceId);
            if (childJob) return childJob.getState();

            const sentence = await SentenceRepository.findById(sentenceId);
            if (sentence?.meaningEn?.trim() && sentence.meaningBn?.trim()) {
              return 'completed';
            }
            return 'missing';
          }),
        );

        const failedIndex = childStates.findIndex(
          (childState) => childState === 'failed' || childState === 'missing',
        );
        if (failedIndex !== -1) {
          state = 'failed';
          failedReason =
            childStates[failedIndex] === 'missing'
              ? `Sentence job ${sentenceIds[failedIndex]} could not be found.`
              : (
                  await sentenceQueue.getJob(sentenceIds[failedIndex])
                )?.failedReason || 'A sentence-generation job failed.';
        } else if (childStates.every((childState) => childState === 'completed')) {
          state = 'completed';
        } else if (childStates.some((childState) => childState === 'active')) {
          state = 'active';
        } else {
          state = 'waiting';
        }
      }
    }

    return {
      jobId: job.id!,
      wordId: job.data.wordId,
      state,
      sentenceIds,
      failedReason,
    };
  },

  async regenerateWithAi(id: string, userId?: string) {
    const sentence = await SentenceRepository.findById(id);
    if (!sentence) throw new NotFoundError('Sentence not found');

    const entity = await ArabicEntityRepository.findById(sentence.entityId);
    const arabicText = entity?.arabicText;
    if (!arabicText) {
      throw new ConflictError('Sentence does not have associated Arabic text');
    }
    if (!isArabicText(arabicText)) {
      throw new ConflictError('Sentence does not have valid Arabic text');
    }

    const createdById = sentence.createdById ?? userId ?? '';
    const existingJob = await sentenceQueue.getJob(sentence.id);
    if (existingJob) {
      const state = await existingJob.getState();
      if (state === 'active') {
        if (existingJob.name !== 'process-sentence') {
          throw new ConflictError(
            'A targeted AI regeneration is already in progress for this sentence',
          );
        }
        return {
          sentenceId: sentence.id,
          jobId: sentence.id,
          queued: true,
          message: 'AI generation is currently in progress',
        };
      }
      if (state === 'waiting' || state === 'delayed') {
        if (existingJob.name !== 'process-sentence') {
          throw new ConflictError(
            'A targeted AI regeneration is already queued for this sentence',
          );
        }
        return {
          sentenceId: sentence.id,
          jobId: sentence.id,
          queued: true,
          message: 'AI generation is already queued',
        };
      }

      try {
        await existingJob.remove();
      } catch (err: unknown) {
        const error = err as Error;
        if (error?.message?.includes('locked')) {
          return {
            sentenceId: sentence.id,
            jobId: sentence.id,
            queued: true,
            message: 'AI generation is currently in progress',
          };
        }
        throw err;
      }
    }

    await sentenceQueue.add(
      'process-sentence',
      { sentenceId: sentence.id, arabicText, createdById },
      { jobId: sentence.id },
    );

    return {
      sentenceId: sentence.id,
      jobId: sentence.id,
      queued: true,
      message: 'AI generation queued successfully',
    };
  },

  async regenerateContext(id: string, userId?: string) {
    const sentence = await SentenceRepository.findById(id);
    if (!sentence) throw new NotFoundError('Sentence not found');

    const entity = await ArabicEntityRepository.findById(sentence.entityId);
    const arabicText = entity?.arabicText;
    if (!arabicText) {
      throw new ConflictError('Sentence does not have associated Arabic text');
    }

    const existingJob = await sentenceQueue.getJob(sentence.id);
    if (existingJob) {
      const state = await existingJob.getState();
      if (state === 'active' || state === 'waiting' || state === 'delayed') {
        if (existingJob.name === 'regenerate-sentence-context') {
          return {
            sentenceId: sentence.id,
            jobId: sentence.id,
            queued: true,
            message: 'Context regeneration is already in progress',
          };
        }
        throw new ConflictError(
          'Another AI operation is already in progress for this sentence',
        );
      }

      await existingJob.remove();
    }

    await sentenceQueue.add(
      'regenerate-sentence-context',
      {
        sentenceId: sentence.id,
        arabicText,
        createdById: sentence.createdById ?? userId ?? '',
      },
      { jobId: sentence.id },
    );

    return {
      sentenceId: sentence.id,
      jobId: sentence.id,
      queued: true,
      message: 'Context regeneration queued successfully',
    };
  },

  async regenerateFeminineForm(id: string) {
    const sentence = await SentenceRepository.findById(id);
    if (!sentence) throw new NotFoundError('Sentence not found');

    const entity = await ArabicEntityRepository.findById(sentence.entityId);
    const arabicText = entity?.arabicText;
    if (!arabicText || !isArabicText(arabicText)) {
      throw new ConflictError('Sentence does not have valid associated Arabic text');
    }

    const existingJob = await sentenceQueue.getJob(sentence.id);
    if (existingJob) {
      const state = await existingJob.getState();
      if (state === 'active' || state === 'waiting' || state === 'delayed') {
        if (existingJob.name === 'regenerate-sentence-feminine-form') {
          return {
            sentenceId: sentence.id,
            jobId: sentence.id,
            queued: true,
            message: 'Feminine-form regeneration is already in progress',
          };
        }
        throw new ConflictError(
          'Another AI operation is already in progress for this sentence',
        );
      }

      await existingJob.remove();
    }

    await sentenceQueue.add(
      'regenerate-sentence-feminine-form',
      { sentenceId: sentence.id },
      { jobId: sentence.id },
    );

    return {
      sentenceId: sentence.id,
      jobId: sentence.id,
      queued: true,
      message: 'Feminine-form regeneration queued successfully',
    };
  },

  async regenerateBanglaPronunciation(id: string) {
    const sentence = await SentenceRepository.findById(id);
    if (!sentence) throw new NotFoundError('Sentence not found');

    const entity = await ArabicEntityRepository.findById(sentence.entityId);
    const arabicText = entity?.arabicText;
    if (!arabicText) {
      throw new ConflictError('Sentence does not have associated Arabic text');
    }
    if (!isArabicText(arabicText)) {
      throw new ConflictError('Sentence does not have valid Arabic text');
    }

    const existingJob = await sentenceQueue.getJob(sentence.id);
    if (existingJob) {
      const state = await existingJob.getState();
      if (state === 'active' || state === 'waiting' || state === 'delayed') {
        if (existingJob.name === 'regenerate-sentence-pronunciation-bn') {
          return {
            sentenceId: sentence.id,
            jobId: sentence.id,
            queued: true,
            message: 'Bangla pronunciation regeneration is already in progress',
          };
        }
        throw new ConflictError(
          'Another AI operation is already in progress for this sentence',
        );
      }

      await existingJob.remove();
    }

    await sentenceQueue.add(
      'regenerate-sentence-pronunciation-bn',
      { sentenceId: sentence.id, arabicText },
      { jobId: sentence.id },
    );

    return {
      sentenceId: sentence.id,
      jobId: sentence.id,
      queued: true,
      message: 'Bangla pronunciation regeneration queued successfully',
    };
  },

  async resyncWords(id: string) {
    const sentence = await SentenceService.getById(id);
    const entity = await ArabicEntityRepository.findById(sentence.entityId);
    if (!entity) throw new NotFoundError('Sentence entity not found');
    await sentenceQueue.add('resync-sentence-words', {
      sentenceId: sentence.id,
      arabicText: entity.arabicText,
    });
    return { sentenceId: sentence.id };
  },
};

export type SentenceService = typeof SentenceService;
