import type { Job } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';
import type { AiService } from '../ai/ai.service.js';
import type { ArabicEntityRepository } from '../arabic-entities/arabic-entity.repository.js';
import { Role } from '../../database/drizzle/enums.js';
import * as dbModule from '../../database/db.js';
import type { SentenceRepository } from './sentence.repository.js';
import { SentenceProcessor, type SentenceJobData } from './sentence.worker.js';
import { WordRepository } from '../words/word.repository.js';
import { enqueueMissingEntityAudio } from '../arabic-entities/entity-audio.queue.js';

vi.mock('../arabic-entities/entity-audio.queue.js', () => ({
  enqueueMissingEntityAudio: vi.fn().mockResolvedValue(true),
}));

describe('SentenceProcessor', () => {
  it('queues both entities when word links are created by sentence processing', async () => {
    vi.mocked(enqueueMissingEntityAudio).mockClear();
    vi.spyOn(dbModule, 'withTransaction').mockImplementation(async (callback) =>
      callback({} as never),
    );
    const sentence = {
      id: 'sentence-1',
      entityId: 'sentence-entity-1',
      words: [],
    };
    const sentences = {
      findById: vi.fn().mockResolvedValue(sentence),
      replaceWords: vi.fn().mockResolvedValue(undefined),
    } as unknown as SentenceRepository;
    const aiWords = {
      createWordViaAi: vi.fn().mockResolvedValue({ id: 'word-1' }),
    };
    const words = {
      findById: vi.fn().mockResolvedValue({
        id: 'word-1',
        entityId: 'word-entity-1',
      }),
    } as unknown as WordRepository;
    const job = {
      name: 'resync-sentence-words',
      data: { sentenceId: 'sentence-1', arabicText: 'كتاب' },
    } as Job<SentenceJobData>;

    await SentenceProcessor.process(job, {
      sentences,
      aiWords: aiWords as never,
      words,
    });

    expect(enqueueMissingEntityAudio).toHaveBeenCalledWith('sentence-entity-1');
    expect(enqueueMissingEntityAudio).toHaveBeenCalledWith('word-entity-1');
  });

  it('updates only the feminine form during targeted regeneration', async () => {
    const sentence = {
      id: 'sentence-1',
      entityId: 'entity-1',
      meaningEn: 'Good morning',
      meaningBn: 'সুপ্রভাত',
    } as unknown as NonNullable<
      Awaited<ReturnType<typeof SentenceRepository.findById>>
    >;
    const update = vi.fn();
    const sentences = {
      findById: vi.fn().mockResolvedValue(sentence),
      update,
    } as unknown as SentenceRepository;
    const entities = {
      findById: vi.fn().mockResolvedValue({ arabicText: 'صباح الخير' }),
    } as unknown as ArabicEntityRepository;
    const ai = {
      generateFeminineForm: vi.fn().mockResolvedValue({
        feminineEn: 'Sabah al-khair',
        feminineBn: 'সাবাহ আল খাইর',
      }),
    } as unknown as AiService;
    const job = {
      name: 'regenerate-sentence-feminine-form',
      data: { sentenceId: 'sentence-1' },
    } as Job<SentenceJobData>;

    await SentenceProcessor.process(job, { sentences, entities, ai });

    expect(ai.generateFeminineForm).toHaveBeenCalledWith({
      arabicText: 'صباح الخير',
      meaningEn: 'Good morning',
      meaningBn: 'সুপ্রভাত',
    });
    expect(update).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledWith(
      'sentence-1',
      expect.objectContaining({
        feminineEn: 'Sabah al-khair',
        feminineBn: 'সাবাহ আল খাইর',
      }),
    );
    expect(Object.keys(update.mock.calls[0][1]).sort()).toEqual(
      ['feminineBn', 'feminineEn', 'updatedAt'].sort(),
    );
  });

  it('runs word sentence example generation as a background batch job', async () => {
    const generateExamplesFromWord = vi.fn().mockResolvedValue([
      { id: 'sentence-1' },
      { id: 'sentence-2' },
    ]);
    const job = {
      name: 'generate-sentences-from-word',
      data: {
        wordId: 'word-1',
        actor: { userId: 'user-1', role: Role.ADMIN },
      },
    } as Job<SentenceJobData>;

    const result = await SentenceProcessor.process(job, {
      generateExamplesFromWord,
    });

    expect(generateExamplesFromWord).toHaveBeenCalledWith('word-1', {
      userId: 'user-1',
      role: Role.ADMIN,
    });
    expect(result).toEqual({ sentenceIds: ['sentence-1', 'sentence-2'] });
  });

  it('persists reply usage in the bilingual when-to-use text', async () => {
    const sentences = {
      findById: vi.fn().mockResolvedValue({ entityId: 'entity-1' }),
      update: vi.fn().mockResolvedValue(undefined),
    } as unknown as SentenceRepository;
    const entities = {
      updatePronunciation: vi.fn().mockResolvedValue(undefined),
    } as unknown as ArabicEntityRepository;
    const ai = {
      generateContent: vi.fn().mockResolvedValue({
        meaningEn: 'Thank you',
        meaningBn: 'ধন্যবাদ',
        pronunciationEn: 'shukran',
        pronunciationBn: 'শুকরান',
        feminineEn: 'Same for both genders',
        feminineBn: 'ছেলে এবং মেয়ে উভয়ের জন্য একই রূপ',
        whenToUseEn:
          '1. Say this in reply to "shukran".\n2. Use it to show gratitude.',
        whenToUseBn:
          '১. কেউ "শুকরান" বললে জবাবে এটি বলা হয়।\n২. কৃতজ্ঞতা জানাতেও এটি ব্যবহার হয়।',
        category: 'Greetings & Introductions',
      }),
    } as unknown as AiService;
    const job = {
      name: 'process-sentence',
      data: { sentenceId: 'sentence-1', arabicText: 'شكراً' },
    } as unknown as Job<SentenceJobData>;

    await SentenceProcessor.process(job, { sentences, entities, ai });

    expect(ai.generateContent).toHaveBeenCalledWith('شكراً');

    expect(sentences.update).toHaveBeenCalledWith(
      'sentence-1',
      expect.objectContaining({
        whenToUseEn:
          '1. Say this in reply to "shukran".\n2. Use it to show gratitude.',
        whenToUseBn:
          '১. কেউ "শুকরান" বললে জবাবে এটি বলা হয়।\n২. কৃতজ্ঞতা জানাতেও এটি ব্যবহার হয়।',
      }),
    );
  });

  it('skips default audio for conversation sentence processing', async () => {
    vi.mocked(enqueueMissingEntityAudio).mockClear();
    vi.spyOn(dbModule, 'withTransaction').mockImplementation(async (callback) =>
      callback({} as never),
    );
    const sentence = {
      id: 'sentence-1',
      entityId: 'sentence-entity-1',
      words: [],
    };
    const sentences = {
      findById: vi.fn().mockResolvedValue(sentence),
      update: vi.fn().mockResolvedValue(undefined),
      replaceWords: vi.fn().mockResolvedValue(undefined),
    } as unknown as SentenceRepository;
    const entities = {
      updatePronunciation: vi.fn().mockResolvedValue(undefined),
    } as unknown as ArabicEntityRepository;
    const ai = {
      generateContent: vi.fn().mockResolvedValue({
        meaningEn: 'Book',
        meaningBn: 'বই',
        pronunciationEn: 'kitab',
        pronunciationBn: 'কিতাব',
        feminineEn: 'Same for both genders',
        feminineBn: 'উভয়ের জন্য একই',
        whenToUseEn: 'Use this word.',
        whenToUseBn: 'এই শব্দটি ব্যবহার করুন।',
        category: 'Greetings & Introductions',
      }),
    } as unknown as AiService;
    const aiWords = {
      createWordViaAi: vi.fn().mockResolvedValue({ id: 'word-1' }),
    };
    const words = {
      findById: vi.fn().mockResolvedValue({
        id: 'word-1',
        entityId: 'word-entity-1',
      }),
    } as unknown as WordRepository;
    const job = {
      name: 'process-sentence',
      data: {
        sentenceId: 'sentence-1',
        arabicText: 'كتاب',
        linkWords: true,
        skipDefaultAudio: true,
      },
    } as unknown as Job<SentenceJobData>;

    await SentenceProcessor.process(job, {
      sentences,
      entities,
      ai,
      aiWords: aiWords as never,
      words,
    });

    expect(enqueueMissingEntityAudio).not.toHaveBeenCalled();
  });

  it('updates only the bilingual context fields during targeted regeneration', async () => {
    const sentence = {
      id: 'sentence-1',
      entityId: 'entity-1',
      meaningEn: 'Good morning',
      meaningBn: 'সুপ্রভাত',
    } as unknown as NonNullable<
      Awaited<ReturnType<typeof SentenceRepository.findById>>
    >;
    const update = vi.fn();
    const sentences = {
      findById: vi.fn().mockResolvedValue(sentence),
      update,
    } as unknown as SentenceRepository;
    const entities = {
      findById: vi.fn().mockResolvedValue({ arabicText: 'صباح الخير' }),
    } as unknown as ArabicEntityRepository;
    const ai = {
      generateUsageContext: vi.fn().mockResolvedValue({
        whenToUseEn:
          '1. Use it as a morning greeting.\n2. Say it when meeting someone in the morning.',
        whenToUseBn:
          '১. সকালের শুভেচ্ছা জানাতে এটি ব্যবহার করুন।\n২. সকালে কারও সাথে দেখা হলে এটি বলা হয়।',
      }),
    } as unknown as AiService;
    const job = {
      name: 'regenerate-sentence-context',
      data: { sentenceId: 'sentence-1', arabicText: 'ignored' },
    } as Job<SentenceJobData>;

    await SentenceProcessor.process(job, { sentences, entities, ai });

    expect(ai.generateUsageContext).toHaveBeenCalledWith({
      itemType: 'sentence',
      arabicText: 'صباح الخير',
      meaningEn: 'Good morning',
      meaningBn: 'সুপ্রভাত',
    });
    expect(update).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledWith(
      'sentence-1',
      expect.objectContaining({
        whenToUseEn:
          '1. Use it as a morning greeting.\n2. Say it when meeting someone in the morning.',
        whenToUseBn:
          '১. সকালের শুভেচ্ছা জানাতে এটি ব্যবহার করুন।\n২. সকালে কারও সাথে দেখা হলে এটি বলা হয়।',
      }),
    );
    const updatedFields = Object.keys(update.mock.calls[0][1]);
    expect(updatedFields.sort()).toEqual(
      ['updatedAt', 'whenToUseBn', 'whenToUseEn'].sort(),
    );
  });

  it('updates only Bangla pronunciation during targeted regeneration', async () => {
    const sentence = {
      id: 'sentence-1',
      entityId: 'entity-1',
    } as unknown as NonNullable<
      Awaited<ReturnType<typeof SentenceRepository.findById>>
    >;
    const update = vi.fn();
    const sentences = {
      findById: vi.fn().mockResolvedValue(sentence),
      update,
    } as unknown as SentenceRepository;
    const updateBanglaPronunciation = vi.fn();
    const entities = {
      findById: vi.fn().mockResolvedValue({ arabicText: 'صباح الخير' }),
      updateBanglaPronunciation,
    } as unknown as ArabicEntityRepository;
    const ai = {
      generateBanglaPronunciation: vi.fn().mockResolvedValue('ছাবাহুল খাইর'),
    } as unknown as AiService;
    const job = {
      name: 'regenerate-sentence-pronunciation-bn',
      data: { sentenceId: 'sentence-1', arabicText: 'ignored' },
    } as Job<SentenceJobData>;

    await SentenceProcessor.process(job, { sentences, entities, ai });

    expect(ai.generateBanglaPronunciation).toHaveBeenCalledWith('صباح الخير');
    expect(updateBanglaPronunciation).toHaveBeenCalledWith(
      'entity-1',
      'ছাবাহুল খাইর',
    );
    expect(update).toHaveBeenCalledWith(
      'sentence-1',
      expect.objectContaining({ pronunciationBn: 'ছাবাহুল খাইর' }),
    );
    expect(Object.keys(update.mock.calls[0][1]).sort()).toEqual(
      ['pronunciationBn', 'updatedAt'].sort(),
    );
  });
});
