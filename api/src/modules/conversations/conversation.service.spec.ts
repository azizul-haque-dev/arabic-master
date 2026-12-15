import { afterEach, describe, expect, it, vi } from 'vitest';
import * as dbModule from '../../database/db.js';
import { ContentStatus, Role } from '../../database/drizzle/enums.js';
import { ArabicEntityRepository } from '../arabic-entities/arabic-entity.repository.js';
import * as EntityAudioQueue from '../arabic-entities/entity-audio.queue.js';
import { SentenceRepository } from '../sentence/sentence.repository.js';
import { ConversationCatalogRepository } from './conversation-catalog.repository.js';
import { ConversationRepository } from './conversation.repository.js';
import { parseConversationDialogue } from './conversation.service.js';
import { ConversationService } from './conversation.service.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('parseConversationDialogue', () => {
  it('parses ordered A/B dialogue lines', () => {
    expect(
      parseConversationDialogue(
        'A: الغرفة مرة وسخة اليوم.\nB - أيوة، لازم نكنسها دحين.',
      ),
    ).toEqual([
      { speaker: 'A', voiceRole: 'A', arabicText: 'الغرفة مرة وسخة اليوم.' },
      { speaker: 'B', voiceRole: 'B', arabicText: 'أيوة، لازم نكنسها دحين.' },
    ]);
  });

  it('rejects unknown dialogue prefixes', () => {
    expect(() =>
      parseConversationDialogue('مرحبا كيف حالك؟'),
    ).toThrow('Invalid dialogue line');
  });

  it('rejects non-Arabic turn text', () => {
    expect(() =>
      parseConversationDialogue('A: Hello room'),
    ).toThrow('Arabic text');
  });

  it('rejects empty dialogue', () => {
    expect(() => parseConversationDialogue('\n \n')).toThrow(
      'at least one A or B line',
    );
  });
});

describe('ConversationService.importDialogue', () => {
  it('queues one audio variant per distinct entity and voice role', async () => {
    const conversation = {
      id: 'conversation-1',
      conversationKey: 'CNV-3000',
      title: 'Imported dialogue',
      topic: 'At a shop',
      topicId: 'topic-1',
      status: ContentStatus.DRAFT,
      createdById: 'user-1',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const entities = new Map([
      ['هذا نص', { id: 'entity-1', arabicText: 'هذا نص' }],
      ['نص آخر', { id: 'entity-2', arabicText: 'نص آخر' }],
    ]);

    vi.spyOn(ConversationCatalogRepository, 'findTopicById').mockResolvedValue({
      id: 'topic-1',
      name: 'At a shop',
    } as never);
    vi.spyOn(dbModule, 'withTransaction').mockImplementation(async (callback) =>
      callback({} as never),
    );
    vi.spyOn(ConversationRepository, 'generateNextConversationKey').mockResolvedValue(
      'CNV-3000',
    );
    vi.spyOn(ConversationRepository, 'insert').mockResolvedValue(
      conversation as never,
    );
    vi.spyOn(ConversationRepository, 'insertTurns').mockResolvedValue(undefined);
    vi.spyOn(ConversationRepository, 'findById').mockResolvedValue(
      conversation as never,
    );
    vi.spyOn(ConversationRepository, 'turnsDetailed').mockResolvedValue([]);

    vi.spyOn(ArabicEntityRepository, 'findByNormalizedText').mockResolvedValue(
      null,
    );
    vi.spyOn(ArabicEntityRepository, 'create').mockImplementation(
      async ({ arabicText }) => entities.get(arabicText) as never,
    );
    vi.spyOn(SentenceRepository, 'findByEntityId').mockResolvedValue(null as never);
    vi.spyOn(SentenceRepository, 'generateNextSentenceKey').mockResolvedValue(
      'SNT-1000',
    );
    vi.spyOn(SentenceRepository, 'insert').mockImplementation(
      async ({ entityId }) =>
        ({
          id: `sentence-${entityId}`,
          entityId,
          meaningEn: 'meaning',
          meaningBn: 'অর্থ',
        }) as never,
    );
    const enqueueAudio = vi
      .spyOn(EntityAudioQueue, 'enqueueMissingConversationAudio')
      .mockResolvedValue(true);

    await ConversationService.importDialogue(
      {
        title: 'Imported dialogue',
        topicId: 'topic-1',
        dialogue:
          'A: هذا نص\nA: هذا نص\nB: هذا نص\nB: نص آخر',
      },
      {
        userId: 'user-1',
        sessionId: 'session-1',
        jwtId: 'jwt-1',
        role: Role.ADMIN,
      },
    );

    expect(enqueueAudio).toHaveBeenCalledTimes(3);
    expect(enqueueAudio).toHaveBeenNthCalledWith(1, 'entity-1', 'A');
    expect(enqueueAudio).toHaveBeenNthCalledWith(2, 'entity-1', 'B');
    expect(enqueueAudio).toHaveBeenNthCalledWith(3, 'entity-2', 'B');
  });
});
