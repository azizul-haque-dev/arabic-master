import { describe, expect, it } from 'vitest';
import { DEFAULT_CATEGORY } from '../../common/constants/category.constant.js';
import type { AiResponse } from './schemas/ai-response.schema.js';
import {
  assertAiOutputLabelsAllowed,
  assertUsageContextLabelsAllowed,
} from './output-policy.js';

const validResponse: AiResponse = {
  text: 'مرحبا',
  meaningBn: 'একটি সাধারণ অভিবাদন',
  meaningEn: 'A common greeting',
  pronunciationBn: 'মারহাবা',
  pronunciationEn: 'Marhaba',
  feminineBn: 'ছেলে এবং মেয়ে উভয়ের জন্য একই রূপ',
  feminineEn: 'Same for both genders',
  whenToUseBn:
    '১. কারও সাথে দেখা হলে এটি উষ্ণ শুভেচ্ছা হিসেবে ব্যবহার করা হয়।\n২. কাউকে স্বাগত জানাতেও এটি বলা হয়।',
  whenToUseEn:
    '1. Use this as a warm greeting when meeting someone.\n2. Say it to welcome someone.',
  category: DEFAULT_CATEGORY,
  noteEn: 'A warm and friendly expression.',
  noteBn: 'একটি আন্তরিক ও বন্ধুত্বপূর্ণ অভিব্যক্তি।',
};

describe('assertAiOutputLabelsAllowed', () => {
  it('accepts two or three concise, numbered usage situations', () => {
    expect(() => assertAiOutputLabelsAllowed(validResponse)).not.toThrow();

    expect(() =>
      assertAiOutputLabelsAllowed({
        ...validResponse,
        whenToUseEn:
          '1. Use it as a greeting.\n2. Use it to welcome someone.\n3. Use it to open a friendly conversation.',
        whenToUseBn:
          '১. শুভেচ্ছা হিসেবে এটি ব্যবহার করুন।\n২. কাউকে স্বাগত জানাতে এটি বলুন।\n৩. বন্ধুত্বপূর্ণ কথোপকথন শুরু করতেও এটি ব্যবহার করুন।',
      }),
    ).not.toThrow();
  });

  it('accepts Western numerals and parenthesized numbering in context lists', () => {
    expect(() =>
      assertUsageContextLabelsAllowed({
        whenToUseEn:
          '1) Use it as a greeting.\n2) Say it when welcoming someone.',
        whenToUseBn:
          '1. কারও সাথে দেখা হলে এটি বলুন।\n2. কাউকে স্বাগত জানাতেও বলুন।',
      }),
    ).not.toThrow();
  });

  it.each([
    ['Saudi', '1. Saudi speakers use this phrase.\n2. Use it in this setting.'],
    ['Saudis', '1. Saudis use this phrase.\n2. Use it in this setting.'],
    ['Saudi Arabia', '1. This phrase is used in Saudi Arabia.\n2. Use it here.'],
    ['Saudi Arabian', '1. A Saudi Arabian expression.\n2. Use it here.'],
    ['Bangla সৌদি', '১. সৌদি মানুষ এটি ব্যবহার করেন।\n২. এই অবস্থায় এটি বলা হয়।'],
    ['Bangla সৌদি আরব', '১. সৌদি-আরবের মানুষ এটি বলেন।\n২. এই অবস্থায় এটি বলা হয়।'],
  ])('rejects prohibited label: %s', (_label, whenToUseEn) => {
    expect(() =>
      assertAiOutputLabelsAllowed({
        ...validResponse,
        whenToUseEn,
      }),
    ).toThrow(/whenToUseEn/);
  });

  it('checks explanatory and pronunciation fields as well as usage context', () => {
    expect(() =>
      assertAiOutputLabelsAllowed({
        ...validResponse,
        meaningBn: 'সৌদি শব্দের অর্থ',
      }),
    ).toThrow(/meaningBn/);
  });

  it('rejects dialect and regional references in usage context', () => {
    expect(() =>
      assertAiOutputLabelsAllowed({
        ...validResponse,
        whenToUseEn:
          '1. Arabs use it as a Hijazi greeting.\n2. They use it to welcome someone.',
      }),
    ).toThrow(/whenToUseEn/);

    expect(() =>
      assertUsageContextLabelsAllowed({
        whenToUseEn:
          '1. Arabs use this as a warm greeting.\n2. They use it to welcome someone.',
        whenToUseBn: '১. নাজদিতে আরবরা এটি বলেন।\n২. কাউকে স্বাগত জানাতেও বলেন।',
      }),
    ).toThrow(/whenToUseBn/);
  });

  it('rejects Saudi-related labels in focused usage-context results', () => {
    expect(() =>
      assertUsageContextLabelsAllowed({
        whenToUseEn: '1. Saudi speakers use it here.\n2. They use it as a reply.',
        whenToUseBn: '১. আরবরা এই পরিস্থিতিতে এটি বলেন।\n২. জবাব হিসেবেও বলেন।',
      }),
    ).toThrow(/whenToUseEn/);

    expect(() =>
      assertUsageContextLabelsAllowed({
        whenToUseEn: '1. Arabs use it here.\n2. They use it as a reply.',
        whenToUseBn: '১. সৌদি আরবের মানুষ এটি বলেন।\n২. জবাব হিসেবেও বলেন।',
      }),
    ).toThrow(/whenToUseBn/);
  });

  it.each([
    ['one point', '1. Use it as a greeting.'],
    [
      'four points',
      '1. Use it as a greeting.\n2. Use it to welcome someone.\n3. Use it to start a conversation.\n4. Use it to say goodbye.',
    ],
    ['unnumbered text', 'Use it as a greeting.\nSay it to welcome someone.'],
  ])('rejects %s in usage context', (_description, whenToUseEn) => {
    expect(() =>
      assertUsageContextLabelsAllowed({
        whenToUseEn,
        whenToUseBn: validResponse.whenToUseBn,
      }),
    ).toThrow(/2 or 3 numbered usage points/);
  });

  it('rejects Arabic script in usage context but leaves pronunciation fields alone', () => {
    expect(() =>
      assertAiOutputLabelsAllowed({
        ...validResponse,
        whenToUseEn:
          '1. Say this in response to تسلم.\n2. Use it to show gratitude.',
      }),
    ).toThrow(/whenToUseEn.*Arabic-script/);

    expect(() =>
      assertUsageContextLabelsAllowed({
        whenToUseEn: '1. Use it as a greeting.\n2. Use it to welcome someone.',
        whenToUseBn: '১. صباح الخير বলার সময়।\n২. কাউকে স্বাগত জানাতে।',
      }),
    ).toThrow(/whenToUseBn.*Arabic-script/);

    expect(() =>
      assertAiOutputLabelsAllowed({
        ...validResponse,
        pronunciationBn: 'صباح الخير',
        pronunciationEn: 'صباح الخير',
      }),
    ).not.toThrow();
  });
});
