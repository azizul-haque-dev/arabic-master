import { describe, expect, it } from 'vitest';
import { createSaudiTeacherPrompt } from '../prompts/prompt.factory.js';
import {
  AIWordExampleSentencesSchema,
  AIBanglaPronunciationSchema,
  AIFeminineFormSchema,
  AIResponseSchema,
} from './ai-response.schema.js';

const response = {
  text: 'تسلم',
  meaningBn: 'ধন্যবাদ',
  meaningEn: 'Thank you',
  pronunciationBn: 'তিসলাম',
  pronunciationEn: 'tislam',
  feminineBn: 'ছেলে এবং মেয়ে উভয়ের জন্য একই রূপ',
  feminineEn: 'Same for both genders',
  whenToUseBn:
    '১. কেউ "তিসলাম" বললে জবাবে এটি বলা হয়।\n২. কৃতজ্ঞতা জানাতেও এটি ব্যবহার হয়।',
  whenToUseEn:
    '1. Say this in response to "tislam".\n2. Use it to express gratitude.',
  category: 'Greetings & Introductions',
};

describe('AIResponseSchema', () => {
  it('keeps numbered reply-use information without Arabic script', () => {
    const parsed = AIResponseSchema.parse(response);

    expect(parsed.whenToUseEn).toContain('1. Say this in response to "tislam".');
    expect(parsed.whenToUseBn).toContain('১. কেউ "তিসলাম" বললে');
    expect(parsed.whenToUseEn).not.toMatch(/\p{Script=Arabic}/u);
    expect(parsed.whenToUseBn).not.toMatch(/\p{Script=Arabic}/u);
  });
});

describe('AIBanglaPronunciationSchema', () => {
  it('accepts Bangla-script pronunciation and rejects mixed-script output', () => {
    expect(
      AIBanglaPronunciationSchema.parse({ pronunciationBn: 'ছাবাহুল খাইর' })
        .pronunciationBn,
    ).toBe('ছাবাহুল খাইর');
    expect(() =>
      AIBanglaPronunciationSchema.parse({ pronunciationBn: 'صباح الخير' }),
    ).toThrow();
    expect(() =>
      AIBanglaPronunciationSchema.parse({ pronunciationBn: 'shobahul khair' }),
    ).toThrow();
  });
});

describe('AIFeminineFormSchema', () => {
  it('accepts the requested Latin and Bangla feminine transliterations', () => {
    expect(
      AIFeminineFormSchema.parse({
        feminineEn: 'ijah ihtaj shay kallimini',
        feminineBn: 'ইজা ইহতায শাই কাল্লিমীনি',
      }),
    ).toEqual({
      feminineEn: 'ijah ihtaj shay kallimini',
      feminineBn: 'ইজা ইহতায শাই কাল্লিমীনি',
    });
  });

  it('accepts paired gender-neutral fallback fields and rejects mixed scripts', () => {
    expect(
      AIFeminineFormSchema.parse({
        feminineEn: 'Same for both genders',
        feminineBn: 'ছেলে এবং মেয়ে উভয়ের জন্য একই রূপ',
      }),
    ).toEqual({
      feminineEn: 'Same for both genders',
      feminineBn: 'ছেলে এবং মেয়ে উভয়ের জন্য একই রূপ',
    });
    expect(() =>
      AIFeminineFormSchema.parse({
        feminineEn: 'صباح الخير',
        feminineBn: 'সাবাহ আল খাইর',
      }),
    ).toThrow();
    expect(() =>
      AIFeminineFormSchema.parse({
        feminineEn: 'Sabah al-khair',
        feminineBn: 'صباح الخير',
      }),
    ).toThrow();
  });
});

describe('AIWordExampleSentencesSchema', () => {
  it('accepts exactly two distinct Arabic example sentences', () => {
    expect(
      AIWordExampleSentencesSchema.safeParse({
        sentences: ['هذا كتاب عربي جديد', 'أقرأ كتابًا جيدًا كل يوم'],
      }).success,
    ).toBe(true);
    expect(
      AIWordExampleSentencesSchema.safeParse({
        sentences: ['هذا كتاب عربي جديد'],
      }).success,
    ).toBe(false);
    expect(
      AIWordExampleSentencesSchema.safeParse({
        sentences: [
          'هذا كتاب عربي جديد',
          'أقرأ كتابًا جيدًا كل يوم',
          'أحب هذا الكتاب',
        ],
      }).success,
    ).toBe(false);
    expect(
      AIWordExampleSentencesSchema.safeParse({
        sentences: ['هذا كتاب عربي جديد', 'هذا كتاب عربي جديد'],
      }).success,
    ).toBe(false);
    expect(
      AIWordExampleSentencesSchema.safeParse({
        sentences: ['This is a good book', 'أقرأ كتابًا جيدًا كل يوم'],
      }).success,
    ).toBe(false);
  });

  it('rejects example sentences outside the 4-to-5-word limit', () => {
    expect(
      AIWordExampleSentencesSchema.safeParse({
        sentences: ['هذا كتاب جديد', 'أقرأ كتابًا جيدًا كل يوم'],
      }).success,
    ).toBe(false);
    expect(
      AIWordExampleSentencesSchema.safeParse({
        sentences: ['هذا كتاب عربي جميل جدًا وجديد', 'أقرأ كتابًا جيدًا كل يوم'],
      }).success,
    ).toBe(false);
  });
});

describe('createSaudiTeacherPrompt', () => {
  it('instructs the model to explain reply usage in the when-to-use text', () => {
    const prompt = createSaudiTeacherPrompt('تسلم');
    const systemMessage = prompt[0].content;

    expect(systemMessage).toContain('whenToUseEn');
    expect(systemMessage).toContain('whenToUseBn');
    expect(systemMessage).toContain('commonly used as a reply');
    expect(systemMessage).toContain('identify useful triggers by pronunciation only');
    expect(systemMessage).toContain(
      'Do not write Arabic-script characters anywhere in either usage-context field.',
    );
    expect(systemMessage).not.toContain('replyOptions');
  });
});
