import type { AiResponse } from './schemas/ai-response.schema.js';

export type AiUsageContextOutput = Pick<
  AiResponse,
  'whenToUseBn' | 'whenToUseEn'
>;

const FORBIDDEN_LABEL_PATTERN =
  /\bsaudi(?:\s*[-–—]?\s*(?:arabia|arabian))?s?\b|সৌদি(?:\s*[-–—]?\s*আরব)?/iu;
const FORBIDDEN_DIALECT_REFERENCE_PATTERN =
  /\b(?:dialects?|najdi|hijazi|najd|hijaz|gulf|egyptian|levantine|maghrebi|msa)\b|নাজদি|নাজদী|হিজাজি|হিজাজী|نجدي|حجازي|نجد|حجاز|لهجة|لهجات|উপভাষা/iu;
const ARABIC_SCRIPT_PATTERN = /\p{Script=Arabic}/u;
const USAGE_CONTEXT_POINT_NUMBERS = {
  whenToUseEn: [['1'], ['2'], ['3']],
  whenToUseBn: [
    ['১', '1'],
    ['২', '2'],
    ['৩', '3'],
  ],
} as const;

const LEARNER_FACING_FIELDS = [
  'text',
  'meaningBn',
  'meaningEn',
  'pronunciationBn',
  'pronunciationEn',
  'feminineBn',
  'feminineEn',
  'whenToUseBn',
  'whenToUseEn',
  'noteEn',
  'noteBn',
] as const satisfies readonly (keyof AiResponse)[];

export function assertAiOutputLabelsAllowed(response: AiResponse): void {
  for (const field of LEARNER_FACING_FIELDS) {
    const value = response[field];
    if (typeof value === 'string' && FORBIDDEN_LABEL_PATTERN.test(value)) {
      throw new Error(
        `AI output field "${field}" contains a prohibited country or nationality label.`,
      );
    }
  }
  assertUsageContextFormatting(response);
  assertUsageContextDialectReferencesOmitted(response);
}

export function assertUsageContextLabelsAllowed(
  response: AiUsageContextOutput,
): void {
  for (const field of ['whenToUseBn', 'whenToUseEn'] as const) {
    if (FORBIDDEN_LABEL_PATTERN.test(response[field])) {
      throw new Error(
        `AI output field "${field}" contains a prohibited country or nationality label.`,
      );
    }
  }
  assertUsageContextFormatting(response);
  assertUsageContextDialectReferencesOmitted(response);
}

function assertUsageContextFormatting(response: AiUsageContextOutput): void {
  for (const field of ['whenToUseBn', 'whenToUseEn'] as const) {
    const value = response[field];
    if (ARABIC_SCRIPT_PATTERN.test(value)) {
      throw new Error(
        `AI output field "${field}" contains prohibited Arabic-script text.`,
      );
    }

    const lines = value
      .split(/\r?\n/u)
      .map((line) => line.trim())
      .filter(Boolean);
    const expectedNumbers = USAGE_CONTEXT_POINT_NUMBERS[field];
    const isNumberedList =
      lines.length >= 2 &&
      lines.length <= expectedNumbers.length &&
      lines.every((line, index) => {
        const match = line.match(/^([0-9\u09E6-\u09EF]+)[.)]\s+(.+)$/u);
        const number: readonly string[] = expectedNumbers[index];
        return (
          match !== null &&
          number.includes(match[1]) &&
          match[2].trim().length > 0
        );
      });

    if (!isNumberedList) {
      throw new Error(
        `AI output field "${field}" must contain 2 or 3 numbered usage points.`,
      );
    }
  }
}

function assertUsageContextDialectReferencesOmitted(
  response: AiUsageContextOutput,
): void {
  for (const field of ['whenToUseBn', 'whenToUseEn'] as const) {
    if (FORBIDDEN_DIALECT_REFERENCE_PATTERN.test(response[field])) {
      throw new Error(
        `AI output field "${field}" contains a prohibited dialect or regional reference.`,
      );
    }
  }
}
