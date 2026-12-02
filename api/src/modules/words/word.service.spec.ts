import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CATEGORY } from '../../common/constants/category.constant.js';
import * as dbModule from '../../database/db.js';
import { Role } from '../../database/drizzle/enums.js';
import type { RequestUser } from '../auth/auth.types.js';
import { ArabicEntityRepository } from '../arabic-entities/arabic-entity.repository.js';
import { WordRepository } from './word.repository.js';
import { wordQueue } from './word.queue.js';
import { WordService } from './word.service.js';

vi.mock('./word.queue.js', () => ({
  wordQueue: { add: vi.fn(), getJob: vi.fn() },
}));

describe('WordService.create', () => {
  const admin: RequestUser = {
    userId: 'admin-1',
    sessionId: 'session-1',
    jwtId: 'jwt-1',
    role: Role.ADMIN,
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('creates Admin-authored words and new entities as DRAFT', async () => {
    const entity = { id: 'entity-1' } as Awaited<
      ReturnType<typeof ArabicEntityRepository.findByNormalizedText>
    >;
    vi.spyOn(ArabicEntityRepository, 'findByNormalizedText').mockResolvedValue(null);
    const createEntity = vi
      .spyOn(ArabicEntityRepository, 'create')
      .mockResolvedValue(entity as NonNullable<typeof entity>);
    vi.spyOn(dbModule, 'withTransaction').mockImplementation(async (callback) =>
      callback({} as never),
    );
    vi.spyOn(WordRepository, 'generateNextWordKey').mockResolvedValue('W-2001');
    const insertWord = vi
      .spyOn(WordRepository, 'insert')
      .mockResolvedValue({ id: 'word-1' } as never);

    await WordService.create(
      {
        text: 'كتاب',
        meaningEn: 'book',
        meaningBn: 'বই',
        whenToUseEn: 'Use for a book.',
        whenToUseBn: 'বই বোঝাতে ব্যবহার করুন।',
        pronunciationEn: 'kitab',
        pronunciationBn: 'কিতাব',
        feminineEn: '',
        feminineBn: '',
        category: DEFAULT_CATEGORY,
      },
      admin,
    );

    expect(createEntity).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'DRAFT', createdById: admin.userId }),
    );
    expect(insertWord).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'DRAFT', createdById: admin.userId }),
      expect.anything(),
    );
  });
});

describe('WordService.regenerateWithAi', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('marks full regeneration to preserve the existing category', async () => {
    const word = {
      id: 'word-1',
      arabicText: 'سيدة',
      entity: { arabicText: 'سيدة' },
      category: 'Directions & Navigation',
    } as NonNullable<Awaited<ReturnType<typeof WordRepository.findDetailedById>>>;
    vi.spyOn(WordRepository, 'findDetailedById').mockResolvedValue(word);
    vi.spyOn(wordQueue, 'getJob').mockResolvedValue(undefined);
    const addJob = vi.spyOn(wordQueue, 'add').mockResolvedValue({} as never);

    await WordService.regenerateWithAi('word-1');

    expect(addJob).toHaveBeenCalledWith(
      'process-word',
      {
        wordId: 'word-1',
        arabicText: 'سيدة',
        preserveCategory: true,
      },
      { jobId: 'word-1' },
    );
  });
});

describe('WordService.regenerateUsageContext', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('queues the supplied full context snapshot', async () => {
    const word = {
      id: 'word-1',
      arabicText: 'أنا',
      entity: { arabicText: 'أنا' },
    } as NonNullable<Awaited<ReturnType<typeof WordRepository.findDetailedById>>>;
    vi.spyOn(WordRepository, 'findDetailedById').mockResolvedValue(word);
    vi.spyOn(wordQueue, 'getJob').mockResolvedValue(undefined);
    const addJob = vi.spyOn(wordQueue, 'add').mockResolvedValue({} as never);
    const context = {
      contextMode: 'with-context' as const,
      arabicText: 'أنا',
      meaningEn: 'I',
      meaningBn: 'আমি',
      pronunciationEn: 'ana',
      pronunciationBn: 'আনা',
      feminineEn: 'Same for both genders',
      feminineBn: 'ছেলে এবং মেয়ে উভয়ের জন্য একই রূপ',
    };

    await WordService.regenerateUsageContext('word-1', context);

    expect(addJob).toHaveBeenCalledWith(
      'regenerate-word-usage',
      { wordId: 'word-1', arabicText: 'أنا', usageContext: context },
      { jobId: 'word-1' },
    );
  });

  it('queues only Arabic text when the admin chooses no context', async () => {
    const word = {
      id: 'word-1',
      arabicText: 'أنا',
      entity: { arabicText: 'أنا' },
    } as NonNullable<Awaited<ReturnType<typeof WordRepository.findDetailedById>>>;
    vi.spyOn(WordRepository, 'findDetailedById').mockResolvedValue(word);
    vi.spyOn(wordQueue, 'getJob').mockResolvedValue(undefined);
    const addJob = vi.spyOn(wordQueue, 'add').mockResolvedValue({} as never);
    const context = {
      contextMode: 'without-context' as const,
      arabicText: 'أنا',
    };

    await WordService.regenerateUsageContext('word-1', context);

    expect(addJob).toHaveBeenCalledWith(
      'regenerate-word-usage',
      { wordId: 'word-1', arabicText: 'أنا', usageContext: context },
      { jobId: 'word-1' },
    );
  });

  it('rejects non-Arabic text supplied for regeneration', async () => {
    const word = {
      id: 'word-1',
      arabicText: 'أنا',
      entity: { arabicText: 'أنا' },
    } as NonNullable<Awaited<ReturnType<typeof WordRepository.findDetailedById>>>;
    vi.spyOn(WordRepository, 'findDetailedById').mockResolvedValue(word);
    const addJob = vi.spyOn(wordQueue, 'add').mockResolvedValue({} as never);
    addJob.mockClear();

    await expect(
      WordService.regenerateUsageContext('word-1', {
        contextMode: 'without-context',
        arabicText: 'hello',
      }),
    ).rejects.toThrow('Word does not have valid Arabic text');
    expect(addJob).not.toHaveBeenCalled();
  });
});
