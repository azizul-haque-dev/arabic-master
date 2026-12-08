import { z } from 'zod';
import { ALLOWED_CATEGORIES } from '../../../common/constants/category.constant.js';
import {
  isArabicText,
  normalizeArabicText,
} from '../../../common/utils/normalize-arabic.util.js';

export const AIResponseSchema = z.object({
  text: z.string().describe('The exact Arabic word or expression'),
  meaningBn: z
    .string()
    .describe('Natural and conversational meaning in Bangla'),
  meaningEn: z
    .string()
    .describe('Natural and conversational meaning in English'),
  pronunciationBn: z
    .string()
    .describe(
      'Practical pronunciation spelling in Bangla script only for Bangla speakers; do not include Arabic text or Latin transliteration',
    ),
  pronunciationEn: z
    .string()
    .describe(
      'Practical pronunciation transliteration using English/Latin letters only; do not include Arabic text or Bangla script',
    ),
  feminineBn: z
    .string()
    .describe(
      'Feminine pronunciation in Bangla script only; do not include Arabic text, Latin transliteration, or explanations. If identical to male, exactly return: ছেলে এবং মেয়ে উভয়ের জন্য একই রূপ',
    ),
  feminineEn: z
    .string()
    .describe(
      'Feminine pronunciation using English/Latin letters only; do not include Arabic text, Bangla script, or explanations. If identical to male, exactly return: Same for both genders',
    ),
  whenToUseBn: z
    .string()
    .describe(
      'Bangla usage context with 2 or 3 concise practical situations, each on its own line numbered ১., ২., and optionally ৩.; use the same situations as the English field. Never include Arabic-script characters. If a reply trigger is useful, give only its Bangla-script pronunciation; do not invent uncertain triggers. Do not mention or compare dialects, regions, countries, or nationalities. Refer to people as আরবরা.',
    ),
  whenToUseEn: z
    .string()
    .describe(
      'English usage context with 2 or 3 concise practical situations, each on its own line numbered 1., 2., and optionally 3.; use the same situations as the Bangla field. Never include Arabic-script characters. If a reply trigger is useful, give only its Latin-letter pronunciation; do not invent uncertain triggers. Do not mention or compare dialects, regions, countries, or nationalities. Refer to people as Arabs.',
    ),
  category: z
    .enum(ALLOWED_CATEGORIES)
    .describe('Best matching category for this word'),
  noteEn: z.string().optional().describe('Any additional notes in English'),
  noteBn: z.string().optional().describe('Any additional notes in Bangla'),
});
export type AiResponse = z.infer<typeof AIResponseSchema>;

export const AIFeminineFormSchema = z.strictObject({
  feminineBn: z
    .string()
    .trim()
    .min(1)
    .refine(
      (value) =>
        value === 'ছেলে এবং মেয়ে উভয়ের জন্য একই রূপ' ||
        /^[\u0980-\u09FF\s]+$/u.test(value),
      'Feminine Bangla form must use Bangla script only',
    ),
  feminineEn: z
    .string()
    .trim()
    .min(1)
    .refine(
      (value) =>
        value === 'Same for both genders' ||
        /^[A-Za-z\s'’-]+$/u.test(value),
      'Feminine English form must use Latin letters only',
    ),
});
export type AiFeminineForm = z.infer<typeof AIFeminineFormSchema>;

export const AIWordExampleSentencesSchema = z
  .strictObject({
    sentences: z
      .array(
        z
          .string()
          .trim()
          .min(1)
          .max(500)
          .refine(isArabicText, 'Sentence text must contain Arabic only')
          .refine((text) => {
            const wordCount = text.split(/\s+/u).length;
            return wordCount >= 4 && wordCount <= 5;
          }, 'Sentence must contain 4 or 5 Arabic words'),
      )
      .length(2),
  })
  .superRefine(({ sentences }, ctx) => {
    if (
      sentences.length === 2 &&
      normalizeArabicText(sentences[0]) === normalizeArabicText(sentences[1])
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['sentences', 1],
        message: 'Example sentences must be distinct',
      });
    }
  });
export type AIWordExampleSentences = z.infer<
  typeof AIWordExampleSentencesSchema
>;

export const AIUsageContextSchema = z.object({
  whenToUseBn: z
    .string()
    .describe(
      'Bangla usage context with 2 or 3 concise practical situations, each on its own line numbered ১., ২., and optionally ৩.; use the same situations as the English field. Never include Arabic-script characters. If a reply trigger is useful, give only its Bangla-script pronunciation; do not invent uncertain triggers. Do not mention or compare dialects, regions, countries, or nationalities. Use আরবরা.',
    ),
  whenToUseEn: z
    .string()
    .describe(
      'English usage context with 2 or 3 concise practical situations, each on its own line numbered 1., 2., and optionally 3.; use the same situations as the Bangla field. Never include Arabic-script characters. If a reply trigger is useful, give only its Latin-letter pronunciation; do not invent uncertain triggers. Do not mention or compare dialects, regions, countries, or nationalities. Use Arabs.',
    ),
});
export type AiUsageContext = z.infer<typeof AIUsageContextSchema>;

export const AIBanglaPronunciationSchema = z.object({
  pronunciationBn: z
    .string()
    .trim()
    .min(1)
    .regex(/^[\u0980-\u09FF\s]+$/u, {
      message: 'Bangla pronunciation must use Bangla script only',
    })
    .describe(
      'Practical pronunciation using Bangla script only; represent Arabic س and ص with ছ',
    ),
});
export type AiBanglaPronunciation = z.infer<
  typeof AIBanglaPronunciationSchema
>;

export const SaudiArabicTranslationSchema = z.object({
  translatedText: z.string().min(1),
});
export type TranslateTextType = z.infer<typeof SaudiArabicTranslationSchema>;
