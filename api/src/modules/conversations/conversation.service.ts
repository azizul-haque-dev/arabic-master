import { v7 as randomUUIDv7 } from 'uuid';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from '../../common/errors/app-error.js';
import { DEFAULT_CATEGORY } from '../../common/constants/category.constant.js';
import { paginated } from '../../common/http/response.js';
import type { UpdateStatusInput } from '../../common/schemas.js';
import {
  assertEditable,
  defaultContentStatus,
  resolveStatusChange,
} from '../../common/utils/content-workflow.util.js';
import { withTransaction, type Tx } from '../../database/db.js';
import type { RequestUser } from '../auth/auth.types.js';
import { isArabicText, normalizeArabicText } from '../../common/utils/normalize-arabic.util.js';
import {
  ContentStatus,
  DifficultyLevel,
  SentenceType,
} from '../../database/drizzle/enums.js';
import { ArabicEntityRepository } from '../arabic-entities/arabic-entity.repository.js';
import { enqueueMissingConversationAudio } from '../arabic-entities/entity-audio.queue.js';
import { ArabicEntityService } from '../arabic-entities/arabic-entity.service.js';
import { SentenceRepository } from '../sentence/sentence.repository.js';
import { sentenceQueue } from '../sentence/sentence.queue.js';
import { ConversationCatalogRepository } from './conversation-catalog.repository.js';
import { ConversationRepository } from './conversation.repository.js';
import * as schema from '../../database/drizzle/schema.js';
import type {
  CreateConversationInput,
  ListConversationQuery,
  ReplaceTurnsInput,
  ImportConversationInput,
  ConversationCatalogItemInput,
  TurnInput,
  UpdateConversationInput,
} from './conversation.schemas.js';

// order আসে array index থেকে (১-ভিত্তিক), client-এর পাঠানো মান থেকে নয়
const toTurnRows = (conversationId: string, turns: TurnInput[]) =>
  turns.map((t, i) => ({
    id: randomUUIDv7(),
    conversationId,
    order: i + 1,
    speaker: t.speaker,
    sentenceId: t.sentenceId,
    voiceRole: t.voiceRole,
  }));

async function assertSentencesExist(tx: Tx, turns: TurnInput[]) {
  const ids = [...new Set(turns.map((t) => t.sentenceId))];
  if (!ids.length) return;
  const found = await ConversationRepository.existingSentenceIds(ids, tx);
  const missing = ids.filter((id) => !found.has(id));
  if (missing.length)
    throw new BadRequestError(`Sentence(s) not found: ${missing.join(', ')}`);
}

async function getById(id: string) {
  const conversation = await ConversationRepository.findById(id);
  if (!conversation) throw new NotFoundError('Conversation not found');
  const [topic, turns] = await Promise.all([
    conversation.topicId
      ? ConversationCatalogRepository.findTopicById(conversation.topicId)
      : Promise.resolve(null),
    ConversationRepository.turnsDetailed(id),
  ]);
  const turnsWithAudio = await Promise.all(
    turns.map(async (turn) => {
      const voiceRole =
        turn.voiceRole === 'B' ? 'B' as const : 'A' as const;
      const entityId = turn.sentence?.entityId;
      if (!entityId) return { ...turn, voiceRole, audioUrl: turn.audioUrl };

      const variant = voiceRole === 'A' ? 'PERSON_A' : 'PERSON_B';
      try {
        const audio = await ArabicEntityService.getAudio(entityId, variant);
        return { ...turn, voiceRole, audioUrl: audio.playbackUrl };
      } catch (error) {
        if (!(error instanceof NotFoundError)) throw error;
        try {
          const fallback = await ArabicEntityService.getAudio(entityId, 'DEFAULT');
          return { ...turn, voiceRole, audioUrl: fallback.playbackUrl };
        } catch (fallbackError) {
          if (!(fallbackError instanceof NotFoundError)) throw fallbackError;
          return { ...turn, voiceRole, audioUrl: turn.audioUrl };
        }
      }
    }),
  );
  return {
    ...conversation,
    topicCatalog: topic,
    topic: topic?.name ?? conversation.topic,
    turns: turnsWithAudio,
  };
}

export function parseConversationDialogue(dialogue: string) {
  const turns: { speaker: string; voiceRole: 'A' | 'B'; arabicText: string }[] = [];
  for (const rawLine of dialogue.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const match = /^([AB])\s*(?:[:\-])\s*(.+)$/.exec(line);
    if (!match)
      throw new BadRequestError(
        `Invalid dialogue line: "${line}". Use "A:" or "B:" before Arabic text.`,
      );
    const arabicText = match[2].trim();
    if (!isArabicText(arabicText))
      throw new BadRequestError(
        `Dialogue line must contain Arabic text only: "${line}"`,
      );
    turns.push({
      speaker: match[1],
      voiceRole: match[1] as 'A' | 'B',
      arabicText,
    });
  }
  if (!turns.length)
    throw new BadRequestError('Dialogue must contain at least one A or B line');
  return turns;
}

export const ConversationService = {
  async list(q: ListConversationQuery) {
    const { items, total } = await ConversationRepository.list(q);
    const counts = await ConversationRepository.turnCounts(items.map((i) => i.id));
    return paginated(
      items.map((i) => ({ ...i, turnCount: counts.get(i.id) ?? 0 })),
      q.page,
      q.limit,
      total,
    );
  },

  getById,

  async create(dto: CreateConversationInput, actor: RequestUser) {
    const { turns = [], ...meta } = dto;
    let topic = meta.topic;
    if (meta.topicId) {
      const catalogTopic = await ConversationCatalogRepository.findTopicById(
        meta.topicId,
      );
      if (!catalogTopic) throw new NotFoundError('Conversation topic not found');
      topic = catalogTopic.name;
    }
    if (!topic?.trim())
      throw new BadRequestError('A topic or topicId is required');
    const id = await withTransaction(async (tx) => {
      await assertSentencesExist(tx, turns);
      const conversationKey = await ConversationRepository.generateNextConversationKey(tx);
      const created = await ConversationRepository.insert(
        {
          id: randomUUIDv7(),
          conversationKey,
          ...meta,
          topic,
          status: defaultContentStatus(actor.role),
          createdById: actor.userId,
        },
        tx,
      );
      if (turns.length)
        await ConversationRepository.insertTurns(toTurnRows(created.id, turns), tx);
      return created.id;
    });
    const result = await getById(id);
    await Promise.all(
      result.turns.map((turn) => {
        const entityId = turn.sentence?.entityId;
        return entityId
          ? enqueueMissingConversationAudio(entityId, turn.voiceRole)
          : Promise.resolve(false);
      }),
    );
    return result;
  },

  async update(id: string, dto: UpdateConversationInput, actor: RequestUser) {
    const conversation = await ConversationRepository.findById(id);
    if (!conversation) throw new NotFoundError('Conversation not found');
    assertEditable(conversation.status, actor.role);
    const patch: UpdateConversationInput = { ...dto };
    if (dto.topicId) {
      const topic = await ConversationCatalogRepository.findTopicById(dto.topicId);
      if (!topic) throw new NotFoundError('Conversation topic not found');
      patch.topic = topic.name;
    }
    await ConversationRepository.update(id, patch);
    return getById(id);
  },

  async replaceTurns(id: string, dto: ReplaceTurnsInput, actor: RequestUser) {
    await withTransaction(async (tx) => {
      const conversation = await ConversationRepository.lockById(id, tx);
      if (!conversation) throw new NotFoundError('Conversation not found');
      assertEditable(conversation.status, actor.role);

      await assertSentencesExist(tx, dto.turns);
      await ConversationRepository.deleteTurns(id, tx);
      if (dto.turns.length)
        await ConversationRepository.insertTurns(toTurnRows(id, dto.turns), tx);
      await ConversationRepository.update(id, {}, tx); // শুধু updatedAt
    });
    const result = await getById(id);
    await Promise.all(
      result.turns.map((turn) => {
        const entityId = turn.sentence?.entityId;
        return entityId
          ? enqueueMissingConversationAudio(entityId, turn.voiceRole)
          : Promise.resolve(false);
      }),
    );
    return result;
  },

  async importDialogue(dto: ImportConversationInput, actor: RequestUser) {
    const topic = await ConversationCatalogRepository.findTopicById(dto.topicId);
    if (!topic) throw new NotFoundError('Conversation topic not found');

    const turns = parseConversationDialogue(dto.dialogue);

    const createdId = await withTransaction(async (tx) => {
      const conversationKey =
        await ConversationRepository.generateNextConversationKey(tx);
      const conversation = await ConversationRepository.insert(
        {
          id: randomUUIDv7(),
          conversationKey,
          title: dto.title,
          topic: topic.name,
          topicId: topic.id,
          status: defaultContentStatus(actor.role),
          createdById: actor.userId,
        },
        tx,
      );

      const sentenceByNormalizedText = new Map<string, {
        id: string;
        entityId: string;
        needsContent: boolean;
        arabicText: string;
        voiceRoles: Set<'A' | 'B'>;
      }>();
      const turnRows: (typeof schema.conversationTurn.$inferInsert)[] = [];

      for (let i = 0; i < turns.length; i++) {
        const turn = turns[i];
        const normalizedText = normalizeArabicText(turn.arabicText);
        let resolved = sentenceByNormalizedText.get(normalizedText);

        if (!resolved) {
          let entity =
            await ArabicEntityRepository.findByNormalizedText(normalizedText, tx);
          if (!entity) {
            entity = await ArabicEntityRepository.create(
              {
                arabicText: turn.arabicText,
                status: defaultContentStatus(actor.role),
                createdById: actor.userId,
              },
              tx,
            );
          }

          let sentence = await SentenceRepository.findByEntityId(entity.id, tx);
          if (!sentence) {
            const sentenceKey =
              await SentenceRepository.generateNextSentenceKey(tx);
            sentence = await SentenceRepository.insert(
              {
                id: randomUUIDv7(),
                sentenceKey,
                entityId: entity.id,
                meaningEn: '',
                meaningBn: '',
                whenToUseEn: '',
                whenToUseBn: '',
                pronunciationEn: '',
                pronunciationBn: '',
                feminineEn: '',
                feminineBn: '',
                sentenceType: SentenceType.LONG,
                difficulty: DifficultyLevel.BEGINNER,
                category: DEFAULT_CATEGORY,
                status: defaultContentStatus(actor.role),
                createdById: actor.userId,
              },
              tx,
            );
          }

          resolved = {
            id: sentence.id,
            entityId: entity.id,
            needsContent:
              !sentence.meaningEn?.trim() || !sentence.meaningBn?.trim(),
            arabicText: turn.arabicText,
            voiceRoles: new Set(),
          };
          sentenceByNormalizedText.set(normalizedText, resolved);
        }
        resolved.voiceRoles.add(turn.voiceRole);

        turnRows.push({
          id: randomUUIDv7(),
          conversationId: conversation.id,
          order: i + 1,
          speaker: turn.speaker,
          sentenceId: resolved.id,
          voiceRole: turn.voiceRole,
        });
      }

      if (turnRows.length)
        await ConversationRepository.insertTurns(turnRows, tx);
      return { id: conversation.id, sentences: [...sentenceByNormalizedText.values()] };
    });

    await Promise.all(
      createdId.sentences.map(async (sentence) => {
        if (sentence.needsContent) {
          const existingJob = await sentenceQueue.getJob(sentence.id);
          if (!existingJob) {
            await sentenceQueue.add(
              'process-sentence',
              {
                sentenceId: sentence.id,
                arabicText: sentence.arabicText,
                createdById: actor.userId,
                createdByRole: actor.role,
                linkWords: true,
                skipDefaultAudio: true,
              },
              { jobId: sentence.id },
            );
          } else {
            const state = await existingJob.getState();
            if (state === 'failed') {
              await existingJob.remove();
              await sentenceQueue.add(
                'process-sentence',
                {
                  sentenceId: sentence.id,
                  arabicText: sentence.arabicText,
                  createdById: actor.userId,
                  createdByRole: actor.role,
                  linkWords: true,
                  skipDefaultAudio: true,
                },
                { jobId: sentence.id },
              );
            }
          }
        }
        await Promise.all(
          [...sentence.voiceRoles].map((voiceRole) =>
            enqueueMissingConversationAudio(sentence.entityId, voiceRole),
          ),
        );
      }),
    );

    return getById(createdId.id);
  },

  async listTopics(search?: string) {
    return ConversationCatalogRepository.listTopics(search);
  },

  async createTopic(dto: ConversationCatalogItemInput, actor: RequestUser) {
    const existing = await ConversationCatalogRepository.findTopicByName(
      dto.name,
    );
    if (existing) return existing;
    return withTransaction((tx) =>
      ConversationCatalogRepository.createTopic(dto.name, actor.userId, tx),
    );
  },

  async updateTopic(id: string, dto: ConversationCatalogItemInput) {
    const existing = await ConversationCatalogRepository.findTopicById(id);
    if (!existing) throw new NotFoundError('Conversation topic not found');
    const duplicate = await ConversationCatalogRepository.findTopicByName(dto.name);
    if (duplicate && duplicate.id !== id)
      throw new ConflictError('A conversation topic with this name already exists');
    return ConversationCatalogRepository.updateTopic(id, dto.name);
  },

  async removeTopic(id: string) {
    if (!(await ConversationCatalogRepository.findTopicById(id)))
      throw new NotFoundError('Conversation topic not found');
    if ((await ConversationCatalogRepository.topicUsageCount(id)) > 0)
      throw new ConflictError('This topic is used by a conversation');
    return withTransaction(async (tx) => {
      await ConversationCatalogRepository.deleteTopic(id, tx);
      return { deleted: true };
    });
  },

  changeStatus(id: string, dto: UpdateStatusInput, actor: RequestUser) {
    return withTransaction(async (tx) => {
      const conversation = await ConversationRepository.lockById(id, tx);
      if (!conversation) throw new NotFoundError('Conversation not found');

      const next = resolveStatusChange({
        from: conversation.status,
        to: dto.status,
        role: actor.role,
        rejectionReason: dto.rejectionReason,
      });

      if (
        dto.status === ContentStatus.IN_REVIEW &&
        !(await ConversationRepository.hasTurns(id, tx))
      ) {
        throw new ConflictError(
          'Add at least one turn before submitting for review',
        );
      }
      if (dto.status === ContentStatus.PUBLISHED) {
        const keys = await ConversationRepository.unpublishedSentenceKeys(id, tx);
        if (keys.length)
          throw new ConflictError(
            `Publish these sentences first: ${keys.join(', ')}`,
          );
      }
      return ConversationRepository.update(id, next, tx);
    });
  },

  async remove(id: string) {
    if (!(await ConversationRepository.findById(id)))
      throw new NotFoundError('Conversation not found');
    await withTransaction(async (tx) => {
      if (await ConversationRepository.usedByLesson(id, tx)) {
        throw new ConflictError(
          'This conversation is used in a lesson. Remove it from the lesson first, or archive it instead.',
        );
      }
      await ConversationRepository.deleteTurns(id, tx); // DB-তে cascade নেই, তাই হাতে
      await ConversationRepository.delete(id, tx);
    });
    return { deleted: true };
  },
};

export type ConversationService = typeof ConversationService;
