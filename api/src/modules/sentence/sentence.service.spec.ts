import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AiService } from '../ai/ai.service.js';
import { ArabicEntityRepository } from '../arabic-entities/arabic-entity.repository.js';
import { Role } from '../../database/drizzle/enums.js';
import * as dbModule from '../../database/db.js';
import type { RequestUser } from '../auth/auth.types.js';
import { sentenceQueue } from './sentence.queue.js';
import { WordRepository } from '../words/word.repository.js';
import { SentenceRepository } from './sentence.repository.js';
import { SentenceService } from './sentence.service.js';
import { enqueueMissingEntityAudio } from '../arabic-entities/entity-audio.queue.js';

vi.mock('./sentence.queue.js', () => ({
  sentenceQueue: { add: vi.fn(), getJob: vi.fn() },
}));
vi.mock('../arabic-entities/entity-audio.queue.js', () => ({
  enqueueMissingEntityAudio: vi.fn().mockResolvedValue(true),
}));

describe('SentenceService.resolveWithAi', () => {
  const admin: RequestUser = {
    userId: 'user-1',
    sessionId: 'session-1',
    jwtId: 'jwt-1',
    role: Role.ADMIN,
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.mocked(enqueueMissingEntityAudio).mockClear();
  });

  describe('SentenceService.create', () => {
    const admin: RequestUser = {
      userId: 'admin-1',
      sessionId: 'session-1',
      jwtId: 'jwt-1',
      role: Role.ADMIN,
    };

    beforeEach(() => {
      vi.restoreAllMocks();
      vi.mocked(enqueueMissingEntityAudio).mockClear();
    });

    it('creates Admin-authored sentences and new entities as DRAFT', async () => {
      const entity = { id: 'entity-1' } as NonNullable<
        Awaited<
        ReturnType<typeof ArabicEntityRepository.findByNormalizedText>
        >
      >;
      vi.spyOn(ArabicEntityRepository, 'findByNormalizedText').mockResolvedValue(null);
      const createEntity = vi
        .spyOn(ArabicEntityRepository, 'create')
        .mockResolvedValue(entity as NonNullable<typeof entity>);
      vi.spyOn(dbModule, 'withTransaction').mockImplementation(async (callback) =>
        callback({} as never),
      );
      vi.spyOn(SentenceRepository, 'generateNextSentenceKey').mockResolvedValue('SNT-2001');
      const insertSentence = vi
        .spyOn(SentenceRepository, 'insert')
        .mockResolvedValue({ id: 'sentence-1' } as never);
      vi.spyOn(SentenceRepository, 'findById').mockResolvedValue({
        id: 'sentence-1',
      } as never);

      await SentenceService.create(
        {
          text: 'صباح الخير',
          meaningEn: 'Good morning',
          meaningBn: 'সুপ্রভাত',
          whenToUseEn: 'Use in the morning.',
          whenToUseBn: 'সকালে ব্যবহার করুন।',
          pronunciationEn: 'sabah alkhayr',
          pronunciationBn: 'সাবাহ আলখাইর',
          feminineEn: '',
          feminineBn: '',
          category: 'Greetings & Introductions',
        },
        admin,
      );

      expect(createEntity).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'DRAFT', createdById: admin.userId }),
      );
      expect(insertSentence).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'DRAFT',
          createdById: admin.userId,
        }),
        expect.anything(),
      );
    });

    it('queues DEFAULT audio for entities newly linked to a sentence', async () => {
      const entity = { id: 'sentence-entity-1' } as NonNullable<
        Awaited<ReturnType<typeof ArabicEntityRepository.findByNormalizedText>>
      >;
      vi.spyOn(
        ArabicEntityRepository,
        'findByNormalizedText',
      ).mockResolvedValue(null);
      vi.spyOn(ArabicEntityRepository, 'create').mockResolvedValue(
        entity as never,
      );
      vi.spyOn(dbModule, 'withTransaction').mockImplementation(
        async (callback) => callback({} as never),
      );
      vi.spyOn(SentenceRepository, 'generateNextSentenceKey').mockResolvedValue(
        'SNT-2003',
      );
      vi.spyOn(SentenceRepository, 'insert').mockResolvedValue({
        id: 'sentence-3',
      } as never);
      vi.spyOn(SentenceRepository, 'findById')
        .mockResolvedValueOnce(null)
        .mockResolvedValue({
          id: 'sentence-3',
          entityId: 'sentence-entity-1',
          words: [],
        } as never);
      vi.spyOn(SentenceRepository, 'replaceWords').mockResolvedValue(undefined);
      vi.spyOn(WordRepository, 'findById').mockResolvedValue({
        id: 'word-1',
        entityId: 'word-entity-1',
      } as never);

      await SentenceService.create(
        {
          text: 'هذا كتاب',
          meaningEn: 'This is a book',
          meaningBn: 'এটি একটি বই',
          whenToUseEn: 'Use as an example.',
          whenToUseBn: 'উদাহরণ হিসেবে ব্যবহার করুন।',
          pronunciationEn: 'hatha kitab',
          pronunciationBn: 'হাযা কিতাব',
          feminineEn: '',
          feminineBn: '',
          category: 'Verbs',
          words: [{ wordId: 'word-1', position: 1 }],
        },
        admin,
      );

      expect(enqueueMissingEntityAudio).toHaveBeenCalledWith(
        'sentence-entity-1',
      );
      expect(enqueueMissingEntityAudio).toHaveBeenCalledWith('word-entity-1');
    });
  });

  it('reuses an existing Arabic sentence without translating the query', async () => {
    const entity = { id: 'entity-1' } as Awaited<
      ReturnType<typeof ArabicEntityRepository.findByNormalizedText>
    >;
    const existing = { id: 'sentence-1', sentenceKey: 'SNT-1001' } as Awaited<
      ReturnType<typeof SentenceRepository.findByEntityId>
    >;
    const sentence = { id: 'sentence-1', sentenceKey: 'SNT-1001' } as Awaited<
      ReturnType<typeof SentenceService.generateWithAi>
    >;
    const translate = vi.spyOn(AiService, 'translateToArabic');
    vi.spyOn(ArabicEntityRepository, 'findByNormalizedText').mockResolvedValue(
      entity,
    );
    vi.spyOn(SentenceRepository, 'findByEntityId').mockResolvedValue(existing);
    const generate = vi
      .spyOn(SentenceService, 'generateWithAi')
      .mockResolvedValue(sentence);

    const result = await SentenceService.resolveWithAi(
      'صباح الخير',
      admin,
      { sentenceType: 'SHORT' },
    );

    expect(translate).not.toHaveBeenCalled();
    expect(generate).toHaveBeenCalledWith(
      'صباح الخير',
      admin,
      { sentenceType: 'SHORT' },
    );
    expect(result).toEqual({ sentence, createdViaAi: false });
  });

  it('rejects non-Arabic text instead of translating it', async () => {
    const translate = vi.spyOn(AiService, 'translateToArabic');

    await expect(
      SentenceService.resolveWithAi('How are you?', admin, {
        sentenceType: 'LONG',
      }),
    ).rejects.toThrow('Only Arabic text');

    expect(translate).not.toHaveBeenCalled();
  });

  it('queues audio for both entities when a related Word is assigned', async () => {
    vi.spyOn(SentenceService, 'getById').mockResolvedValue({
      id: 'sentence-1',
      entityId: 'sentence-entity-1',
      relatedWordId: null,
    } as never);
    vi.spyOn(SentenceRepository, 'update').mockResolvedValue({
      id: 'sentence-1',
    } as never);
    vi.spyOn(SentenceRepository, 'findById').mockResolvedValue({
      id: 'sentence-1',
    } as never);
    vi.spyOn(WordRepository, 'findById').mockResolvedValue({
      id: 'word-1',
      entityId: 'word-entity-1',
    } as never);

    await SentenceService.update('sentence-1', {
      relatedWordId: 'word-1',
    });

    expect(enqueueMissingEntityAudio).toHaveBeenCalledWith(
      'sentence-entity-1',
    );
    expect(enqueueMissingEntityAudio).toHaveBeenCalledWith('word-entity-1');
  });

  it('generates short LONG sentences and links both to their source Word', async () => {
    vi.spyOn(WordRepository, 'findDetailedById').mockResolvedValue({
      entityId: 'word-entity-1',
      arabicText: 'كتاب',
      meaningEn: 'book',
      meaningBn: 'বই',
    } as never);
    const generateExamples = vi
      .spyOn(AiService, 'generateWordSentenceExamples')
      .mockResolvedValue(['هذا كتاب عربي جديد', 'أقرأ كتابًا جيدًا كل يوم']);
    const firstSentence = { id: 'sentence-1' } as never;
    const secondSentence = { id: 'sentence-2' } as never;
    const generateSentence = vi
      .spyOn(SentenceService, 'generateWithAi')
      .mockResolvedValueOnce(firstSentence)
      .mockResolvedValueOnce(secondSentence);

    const sentences = await SentenceService.generateExamplesFromWord(
      'word-1',
      admin,
    );

    expect(generateExamples).toHaveBeenCalledWith({
      arabicText: 'كتاب',
      meaningEn: 'book',
      meaningBn: 'বই',
    });
    expect(generateSentence).toHaveBeenNthCalledWith(
      1,
      'هذا كتاب عربي جديد',
      admin,
      { relatedWordId: 'word-1', sentenceType: 'LONG' },
    );
    expect(generateSentence).toHaveBeenNthCalledWith(
      2,
      'أقرأ كتابًا جيدًا كل يوم',
      admin,
      { relatedWordId: 'word-1', sentenceType: 'LONG' },
    );
    expect(sentences).toEqual([firstSentence, secondSentence]);
  });

  it('queues word sentence generation without calling AI in the request', async () => {
    vi.spyOn(WordRepository, 'findDetailedById').mockResolvedValue({
      entityId: 'word-entity-1',
      arabicText: 'كتاب',
      meaningEn: 'book',
      meaningBn: 'বই',
    } as never);
    vi.mocked(sentenceQueue.add).mockResolvedValue({ id: 'batch-1' } as never);
    const generateExamples = vi.spyOn(AiService, 'generateWordSentenceExamples');

    const result = await SentenceService.queueExamplesFromWord('word-1', admin);

    expect(result).toEqual({ jobId: 'batch-1', queued: true });
    expect(sentenceQueue.add).toHaveBeenCalledWith(
      'generate-sentences-from-word',
      {
        wordId: 'word-1',
        actor: { userId: admin.userId, role: admin.role },
      },
      { jobId: expect.any(String) },
    );
    expect(enqueueMissingEntityAudio).toHaveBeenCalledWith('word-entity-1');
    expect(generateExamples).not.toHaveBeenCalled();
  });

  it('keeps the batch active until both sentence jobs complete', async () => {
    vi.mocked(sentenceQueue.getJob)
      .mockResolvedValueOnce({
        id: 'batch-1',
        name: 'generate-sentences-from-word',
        data: { wordId: 'word-1' },
        returnvalue: { sentenceIds: ['sentence-1', 'sentence-2'] },
        failedReason: '',
        getState: vi.fn().mockResolvedValue('completed'),
      } as never)
      .mockResolvedValueOnce({
        getState: vi.fn().mockResolvedValue('completed'),
      } as never)
      .mockResolvedValueOnce({
        getState: vi.fn().mockResolvedValue('active'),
      } as never);

    const result =
      await SentenceService.getWordSentenceBatchJobStatus('batch-1');

    expect(result).toEqual({
      jobId: 'batch-1',
      wordId: 'word-1',
      state: 'active',
      sentenceIds: ['sentence-1', 'sentence-2'],
      failedReason: null,
    });
  });

  it('reports the batch complete after both sentence jobs complete', async () => {
    vi.mocked(sentenceQueue.getJob)
      .mockResolvedValueOnce({
        id: 'batch-1',
        name: 'generate-sentences-from-word',
        data: { wordId: 'word-1' },
        returnvalue: { sentenceIds: ['sentence-1', 'sentence-2'] },
        failedReason: '',
        getState: vi.fn().mockResolvedValue('completed'),
      } as never)
      .mockResolvedValueOnce({
        getState: vi.fn().mockResolvedValue('completed'),
      } as never)
      .mockResolvedValueOnce({
        getState: vi.fn().mockResolvedValue('completed'),
      } as never);

    const result =
      await SentenceService.getWordSentenceBatchJobStatus('batch-1');

    expect(result.state).toBe('completed');
    expect(result.sentenceIds).toEqual(['sentence-1', 'sentence-2']);
    expect(result.failedReason).toBeNull();
  });

  it('surfaces a failed child sentence job in batch status', async () => {
    vi.mocked(sentenceQueue.getJob)
      .mockResolvedValueOnce({
        id: 'batch-1',
        name: 'generate-sentences-from-word',
        data: { wordId: 'word-1' },
        returnvalue: { sentenceIds: ['sentence-1', 'sentence-2'] },
        failedReason: '',
        getState: vi.fn().mockResolvedValue('completed'),
      } as never)
      .mockResolvedValueOnce({
        getState: vi.fn().mockResolvedValue('completed'),
      } as never)
      .mockResolvedValueOnce({
        getState: vi.fn().mockResolvedValue('failed'),
        failedReason: 'Gemini unavailable',
      } as never)
      .mockResolvedValueOnce({
        failedReason: 'Gemini unavailable',
      } as never);

    const result =
      await SentenceService.getWordSentenceBatchJobStatus('batch-1');

    expect(result.state).toBe('failed');
    expect(result.failedReason).toBe('Gemini unavailable');
    expect(result.sentenceIds).toEqual(['sentence-1', 'sentence-2']);
  });

  it('queues feminine-form regeneration for valid Arabic sentence text', async () => {
    vi.spyOn(SentenceRepository, 'findById').mockResolvedValue({
      id: 'sentence-1',
      entityId: 'entity-1',
    } as never);
    vi.spyOn(ArabicEntityRepository, 'findById').mockResolvedValue({
      arabicText: 'صباح الخير',
    } as never);
    vi.mocked(sentenceQueue.add).mockResolvedValue({ id: 'sentence-1' } as never);

    const result = await SentenceService.regenerateFeminineForm('sentence-1');

    expect(result).toEqual({
      sentenceId: 'sentence-1',
      jobId: 'sentence-1',
      queued: true,
      message: 'Feminine-form regeneration queued successfully',
    });
    expect(sentenceQueue.add).toHaveBeenCalledWith(
      'regenerate-sentence-feminine-form',
      { sentenceId: 'sentence-1' },
      { jobId: 'sentence-1' },
    );
  });

  it('creates an Arabic Entity and links generated Sentence records to the Word', async () => {
    const entity = { id: 'entity-1' } as NonNullable<
      Awaited<
      ReturnType<typeof ArabicEntityRepository.findByNormalizedText>
      >
    >;
    vi.spyOn(ArabicEntityRepository, 'findByNormalizedText').mockResolvedValue(null);
    const createEntity = vi
      .spyOn(ArabicEntityRepository, 'create')
      .mockResolvedValue(entity as NonNullable<typeof entity>);
    vi.spyOn(dbModule, 'withTransaction').mockImplementation(async (callback) =>
      callback({} as never),
    );
    vi.spyOn(SentenceRepository, 'generateNextSentenceKey').mockResolvedValue(
      'SNT-2002',
    );
    const insertSentence = vi
      .spyOn(SentenceRepository, 'insert')
      .mockResolvedValue({ id: 'sentence-2' } as never);
    const savedSentence = { id: 'sentence-2' } as never;
    vi.spyOn(SentenceRepository, 'findById').mockResolvedValue(savedSentence);
    vi.spyOn(WordRepository, 'findById').mockResolvedValue({
      id: 'word-1',
      entityId: 'word-entity-1',
    } as never);

    await SentenceService.generateWithAi('هذا كتاب جديد', admin, {
      relatedWordId: 'word-1',
    });

    expect(createEntity).toHaveBeenCalledWith(
      expect.objectContaining({
        arabicText: 'هذا كتاب جديد',
        status: 'DRAFT',
        createdById: admin.userId,
      }),
    );
    expect(insertSentence).toHaveBeenCalledWith(
      expect.objectContaining({
        entityId: entity.id,
        relatedWordId: 'word-1',
        status: 'DRAFT',
      }),
      expect.anything(),
    );
    expect(sentenceQueue.add).toHaveBeenCalledWith(
      'process-sentence',
      expect.objectContaining({
        sentenceId: 'sentence-2',
        arabicText: 'هذا كتاب جديد',
      }),
      { jobId: 'sentence-2' },
    );
    expect(enqueueMissingEntityAudio).toHaveBeenCalledWith('entity-1');
    expect(enqueueMissingEntityAudio).toHaveBeenCalledWith('word-entity-1');
  });
});
