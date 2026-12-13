import { describe, expect, it } from 'vitest';
import { parseConversationDialogue } from './conversation.service.js';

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
