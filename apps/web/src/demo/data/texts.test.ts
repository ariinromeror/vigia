import { describe, expect, it } from 'vitest';
import { DEMO_PROBLEM_IDS } from './problem-ids.ts';
import { DEMO_TEXTS, type DemoTexts } from './texts.ts';

const flat = (texts: DemoTexts): string[] => [
  ...Object.values(texts.problemTitle),
  texts.muteReason,
  texts.proposedRuleReason,
  texts.noteBody,
  texts.proposalReason,
  texts.restartSummary('blog'),
  texts.wholeServer,
  ...Object.values(texts.groups),
];

describe('demo texts', () => {
  it('both languages name exactly the demo problems', () => {
    for (const lang of ['es', 'en'] as const)
      expect(Object.keys(DEMO_TEXTS[lang].problemTitle).sort(), lang).toEqual([...DEMO_PROBLEM_IDS].sort());
  });

  it('no text is empty', () => {
    for (const lang of ['es', 'en'] as const)
      for (const value of flat(DEMO_TEXTS[lang])) expect(value.trim(), lang).not.toBe('');
  });

  it('no problem title is the same in both languages', () => {
    for (const id of DEMO_PROBLEM_IDS) expect(DEMO_TEXTS.en.problemTitle[id], id).not.toBe(DEMO_TEXTS.es.problemTitle[id]);
  });
});
