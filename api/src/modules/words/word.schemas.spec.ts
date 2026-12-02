import { describe, expect, it } from 'vitest';
import {
  createWordSchema,
  regenerateWordUsageSchema,
  updateWordSchema,
} from './word.schemas.js';

const word = {
  text: 'تسلم',
  meaningEn: 'Thank you',
  meaningBn: 'ধন্যবাদ',
  whenToUseEn: 'To thank someone.',
  whenToUseBn: 'কাউকে ধন্যবাদ জানাতে।',
  pronunciationEn: 'tislam',
  pronunciationBn: 'তিসলাম',
  feminineEn: 'Same for both genders',
  feminineBn: 'ছেলে এবং মেয়ে উভয়ের জন্য একই রূপ',
  category: 'Greetings & Introductions',
};

describe('word schemas', () => {
  it('does not accept a separate reply-options field', () => {
    expect(
      createWordSchema.safeParse({ ...word, replyOptions: [] }).success,
    ).toBe(false);
    expect(updateWordSchema.safeParse({ replyOptions: [] }).success).toBe(
      false,
    );
  });

  it('accepts full context or Arabic-only usage regeneration input', () => {
    expect(
      regenerateWordUsageSchema.safeParse({
        contextMode: 'with-context',
        arabicText: 'تسلم',
        meaningEn: 'Thank you',
        meaningBn: 'ধন্যবাদ',
        pronunciationEn: 'tislam',
        pronunciationBn: 'তিসলাম',
        feminineEn: 'Same for both genders',
        feminineBn: 'ছেলে এবং মেয়ে উভয়ের জন্য একই রূপ',
      }).success,
    ).toBe(true);
    expect(
      regenerateWordUsageSchema.safeParse({
        contextMode: 'without-context',
        arabicText: 'تسلم',
      }).success,
    ).toBe(true);
  });

  it('rejects missing context fields and extra fields in Arabic-only mode', () => {
    expect(
      regenerateWordUsageSchema.safeParse({
        contextMode: 'with-context',
        arabicText: 'تسلم',
        meaningEn: 'Thank you',
      }).success,
    ).toBe(false);
    expect(
      regenerateWordUsageSchema.safeParse({
        contextMode: 'without-context',
        arabicText: 'تسلم',
        meaningEn: 'Thank you',
      }).success,
    ).toBe(false);
  });
});
