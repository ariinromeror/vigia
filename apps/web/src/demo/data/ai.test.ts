import { describe, expect, it } from 'vitest';
import { demoAiSettings, demoConnections, demoExplanation } from './ai.ts';
import { DEMO_PROBLEM_IDS } from './problems.ts';

const NOW = Date.UTC(2026, 11, 14, 10, 7, 13);

describe('demo AI data', () => {
  it('explanation follows lang', () => {
    for (const id of DEMO_PROBLEM_IDS) {
      const es = demoExplanation(id, 'es').explanation;
      const en = demoExplanation(id, 'en').explanation;
      expect(es?.lang).toBe('es');
      expect(en?.lang).toBe('en');
      expect(es?.simple).not.toBe(en?.simple);
      expect(es?.technical).not.toBe(en?.technical);
    }
  });

  it('an explanation is ready and says which provider wrote it', () => {
    const answer = demoExplanation(DEMO_PROBLEM_IDS[0], 'es');
    expect(answer.status).toBe('ready');
    expect(answer.explanation?.simple).toContain('nube');
    expect(answer.explanation?.provider).toBe('groq');
  });

  it('an unknown problem has the explanation off', () => {
    expect(demoExplanation('nope', 'en')).toEqual({ status: 'off' });
  });

  it('the AI settings follow lang and name the day of now', () => {
    const es = demoAiSettings('es', NOW);
    const en = demoAiSettings('en', NOW);
    expect(es.language).toBe('es');
    expect(en.language).toBe('en');
    expect(es.latest?.text).not.toBe(en.latest?.text);
    expect(es.latest?.day).toBe('2026-12-14');
  });

  it('the saved connection shows only the last 4 characters', () => {
    const [groq] = demoConnections(NOW);
    expect(groq?.provider).toBe('groq');
    expect(groq?.last4).toHaveLength(4);
    expect(Date.parse(groq?.updatedAt ?? '')).toBeLessThan(NOW);
  });
});
