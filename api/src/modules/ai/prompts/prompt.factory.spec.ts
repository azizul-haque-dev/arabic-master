import { describe, expect, it } from 'vitest';
import {
  createBanglaPronunciationPrompt,
  createFeminineFormPrompt,
  createSaudiTeacherPrompt,
  createUsageContextPrompt,
  createWordSentenceExamplesPrompt,
  textToTranslateSaudiNativeArabic,
} from './prompt.factory.js';

describe('AI dialect prompts', () => {
  it('creates practical examples for everyday conversation from a Word', () => {
    const [systemMessage, userMessage] = createWordSentenceExamplesPrompt({
      arabicText: 'كتاب',
      meaningEn: 'book',
      meaningBn: 'বই',
    });

    expect(systemMessage.content).toContain(
      'naturally say or hear in an everyday conversation',
    );
    expect(systemMessage.content).toContain(
      'specifically in everyday Hijazi Arabic, not Modern Standard Arabic or Najdi Arabic',
    );
    expect(systemMessage.content).toContain(
      'each containing exactly 4 or 5 whitespace-separated Arabic words',
    );
    expect(systemMessage.content).toContain(
      'Use familiar everyday vocabulary and one simple clause per sentence',
    );
    expect(systemMessage.content).toContain('brief, standalone utterance');
    expect(systemMessage.content).toContain(
      'Avoid abstract, literary, or textbook-style examples',
    );
    expect(userMessage.content).toContain('Arabic word or expression: كتاب');
  });

  it('generates only Bangla pronunciation using spoken Jeddah/Makkah Hijazi', () => {
    const [systemMessage, userMessage] =
      createBanglaPronunciationPrompt('صباح الخير');

    expect(userMessage.content).toBe('صباح الخير');
    expect(systemMessage.content).toContain(
      'Write the pronunciation using Bangla script only.',
    );
    expect(systemMessage.content).toContain(
      'Target everyday spoken Hijazi Arabic as commonly heard in Jeddah and Makkah.',
    );
    expect(systemMessage.content).toContain(
      'Use phonetic or IPA reasoning internally as a consistency check, but do not output IPA.',
    );
    expect(systemMessage.content).toContain(
      'use the common, best-supported Hijazi form',
    );
    expect(systemMessage.content).toContain(
      'claim native-speaker or reference verification.',
    );
    expect(systemMessage.content).toContain(
      'Return only the pronunciation field.',
    );
  });

  it('transliterates already-feminine Arabic and reserves fallback for neutral expressions', () => {
    const [systemMessage, userMessage] = createFeminineFormPrompt({
      arabicText: 'إذا احتجتي شي كلميني',
      meaningEn: 'If you need anything, call me',
      meaningBn: 'কিছু লাগলে আমাকে ফোন করো',
    });

    expect(systemMessage.content).toContain(
      'These fields are pronunciation/transliteration, not meaning or translation',
    );
    expect(systemMessage.content).toContain(
      'If it contains feminine forms, preserve those forms and transliterate them',
    );
    expect(systemMessage.content).toContain(
      'Never use these fallback strings for an Arabic sentence that contains feminine forms.',
    );
    expect(systemMessage.content).toContain(
      '"إذا احتجتي شي كلميني", output feminineEn "ijah ihtaj shay kallimini" and feminineBn "ইজা ইহতায শাই কাল্লিমীনি"',
    );
    expect(userMessage.content).toBe(
      'Arabic sentence: إذا احتجتي شي كلميني\nMeaning (English): If you need anything, call me\nMeaning (Bangla): কিছু লাগলে আমাকে ফোন করো',
    );
  });

  it('sends only the Arabic text as the content-generation user message', () => {
    const [systemMessage, userMessage] = createSaudiTeacherPrompt('مرحبا');

    expect(userMessage.content).toBe('مرحبا');
    expect(systemMessage.content).not.toContain('مرحبا');
  });

  it('uses the saved category as authoritative context during word regeneration', () => {
    const [systemMessage, userMessage] = createSaudiTeacherPrompt(
      'سيدة',
      'Directions & Navigation',
    );

    expect(userMessage.content).toBe(
      'Arabic text: سيدة\nExisting category: Directions & Navigation',
    );
    expect(systemMessage.content).toContain(
      'treat it as authoritative context for disambiguating meanings',
    );
    expect(systemMessage.content).toContain(
      'return that exact category. Do not change or translate the Arabic text.',
    );
  });

  it('requests Najdi and Hijazi distinctions in the matching Bangla and English fields', () => {
    const [systemMessage] = createSaudiTeacherPrompt('مرحبا');

    expect(systemMessage.content).toContain('Najdi and Hijazi');
    expect(systemMessage.content).toContain('whenToUseBn');
    expect(systemMessage.content).toContain('whenToUseEn');
    expect(systemMessage.content).toContain('"Arabs"');
    expect(systemMessage.content).toContain('"আরবরা"');
    expect(systemMessage.content).toContain('Bangla pronunciation and explanations in Bangla');
    expect(systemMessage.content).toContain('English pronunciation and explanations in English');
  });

  it('uses natural sound-based Bangla pronunciation instead of fixed letter mappings', () => {
    const [systemMessage] = createSaudiTeacherPrompt('مرحبا');

    expect(systemMessage.content).toContain(
      'represent /s/ with স rather than ছ',
    );
    expect(systemMessage.content).toContain(
      'Hijazi realization of ق from the word and context instead of automatically mapping every ق to গ.',
    );
    expect(systemMessage.content).not.toContain(
      'always use the Bangla letter ছ',
    );
  });

  it('applies the same cautious Hijazi phonetic guidance to pronunciation prompts', () => {
    const prompts = [
      createSaudiTeacherPrompt('قمر')[0].content,
      createBanglaPronunciationPrompt('قمر')[0].content,
      createFeminineFormPrompt({
        arabicText: 'قمر',
        meaningEn: 'moon',
        meaningBn: 'চাঁদ',
      })[0].content,
    ];

    for (const prompt of prompts) {
      expect(prompt).toContain(
        'Target everyday spoken Hijazi Arabic as commonly heard in Jeddah and Makkah.',
      );
      expect(prompt).toContain(
        'Use phonetic or IPA reasoning internally as a consistency check, but do not output IPA.',
      );
      expect(prompt).toContain(
        'Hijazi realization of ق from the word and context instead of automatically mapping every ق to গ.',
      );
      expect(prompt).not.toContain(
        'For Arabic ق, write গ in Bangla-script pronunciation',
      );
    }
  });

  it('keeps regular and feminine pronunciation fields in their matching script', () => {
    const [systemMessage] = createSaudiTeacherPrompt('مرحبا');

    expect(systemMessage.content).toContain(
      'pronunciationBn and feminineBn must use Bangla script only; pronunciationEn and feminineEn must use English/Latin letters only.',
    );
    expect(systemMessage.content).toContain(
      'preserve the required "same for both genders" fallback strings when no distinct feminine form exists.',
    );
  });

  it('uses the shared Najdi/Hijazi form when translating without regional context', () => {
    const [systemMessage] = textToTranslateSaudiNativeArabic('Hello');

    expect(systemMessage.content).toContain('spoken Najdi and Hijazi Arabic');
    expect(systemMessage.content).toContain(
      'Prefer wording shared across both dialects',
    );
    expect(systemMessage.content).toContain('Output ONLY the Arabic translation.');
  });

  it('generates only bilingual usage context for the requested item type', () => {
    const [systemMessage, userMessage] = createUsageContextPrompt({
      itemType: 'sentence',
      arabicText: 'مرحبا',
      meaningEn: 'Hello',
      meaningBn: 'হ্যালো',
    });

    expect(systemMessage.content).toContain('whenToUseEn in English');
    expect(systemMessage.content).toContain('whenToUseBn in Bangla');
    expect(systemMessage.content).toContain('Never use "Saudi"');
    expect(userMessage.content).toContain('Arabic sentence: مرحبا');
    expect(userMessage.content).toContain('Meaning in English: Hello');
    expect(userMessage.content).toContain('Meaning in Bangla: হ্যালো');
  });

  it('includes all supplied word details as usage context', () => {
    const [, userMessage] = createUsageContextPrompt({
      itemType: 'word',
      arabicText: 'أنا',
      meaningEn: 'I',
      meaningBn: 'আমি',
      pronunciationEn: 'ana',
      pronunciationBn: 'আনা',
      feminineEn: 'Same for both genders',
      feminineBn: 'ছেলে এবং মেয়ে উভয়ের জন্য একই রূপ',
    });

    expect(userMessage.content).toContain('Arabic word: أنا');
    expect(userMessage.content).toContain('Meaning in English: I');
    expect(userMessage.content).toContain('Meaning in Bangla: আমি');
    expect(userMessage.content).toContain('Pronunciation in English: ana');
    expect(userMessage.content).toContain('Pronunciation in Bangla: আনা');
    expect(userMessage.content).toContain(
      'Feminine form / pronunciation in English: Same for both genders',
    );
    expect(userMessage.content).toContain(
      'Feminine form / pronunciation in Bangla: ছেলে এবং মেয়ে উভয়ের জন্য একই রূপ',
    );
  });

  it('omits all optional context when only Arabic text is supplied', () => {
    const [, userMessage] = createUsageContextPrompt({
      itemType: 'word',
      arabicText: 'أنا',
    });

    expect(userMessage.content).toBe('Arabic word: أنا');
  });

  it('keeps usage explanations simple without dialect comparisons', () => {
    const prompts = [
      createSaudiTeacherPrompt('مرحبا')[0].content,
      createUsageContextPrompt({
        itemType: 'word',
        arabicText: 'مرحبا',
        meaningEn: 'Hello',
        meaningBn: 'হ্যালো',
      })[0].content,
    ];

    for (const prompt of prompts) {
      expect(prompt).toContain(
        'Give 2 or 3 concise, practical situations explaining when the expression is used.',
      );
      expect(prompt).toContain(
        'Format each field as a numbered list with one situation per line',
      );
      expect(prompt).toContain(
        'use "1.", "2.", optionally "3." in English, and "১.", "২.", optionally "৩." in Bangla.',
      );
      expect(prompt).toContain(
        'Use the same number of corresponding situations in both languages.',
      );
      expect(prompt).toContain(
        'If the expression is commonly used as a reply, identify useful triggers by pronunciation only',
      );
      expect(prompt).toContain(
        'Do not write Arabic-script characters anywhere in either usage-context field.',
      );
      expect(prompt).toContain(
        'accepting an apology for a minor mistake, inconvenience, or lateness',
      );
      expect(prompt).toContain(
        'responding when something is unavailable or plans change',
      );
      expect(prompt).toContain(
        '"কোনো ব্যাপার না" / "সমস্যা নেই" in Bangla and "no worries" / "it\'s fine" / "it\'s okay" / "no big deal" in English',
      );
      expect(prompt).toContain(
        'do not invent uncertain triggers',
      );
      expect(prompt).toContain(
        'include only its pronunciation in the usage explanation',
      );
      expect(prompt).toContain('"shukran" in English and "শুকরান" in Bangla');
      expect(prompt).toContain(
        'Include multiple common triggers when supported by the expression and meaning',
      );
      expect(prompt).toContain(
        'Do not mention dialects, dialect names, regions, or compare varieties.',
      );
      expect(prompt).toContain(
        'Arabs use this as a warm greeting when meeting someone.',
      );
      expect(prompt).toContain(
        'কারও সাথে দেখা হলে আরবরা উষ্ণ শুভেচ্ছা হিসেবে এটি ব্যবহার করেন।',
      );
      expect(prompt).not.toContain('شكرًا');
      expect(prompt).not.toContain('This is the Hijazi form');
      expect(prompt).not.toContain('[Najdi form]');
      expect(prompt).not.toContain('[নাজদি রূপ]');
    }
  });
});
