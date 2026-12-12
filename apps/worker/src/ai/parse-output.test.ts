import { describe, expect, it } from 'vitest';
import { AiError } from './ai-error.ts';
import { MAX_LEVEL_CHARS, parseExplanation } from './parse-output.ts';

const ok = { simple: 'Se llenó el disco.', technical: 'df muestra 100 %.', confidence: 'high' };

describe('parseExplanation', () => {
  it('reads a clean JSON object', () => {
    expect(parseExplanation(JSON.stringify(ok))).toEqual(ok);
  });

  it('reads JSON wrapped in a code fence and chatter', () => {
    const raw = 'Claro:\n```json\n' + JSON.stringify(ok) + '\n```\nListo.';
    expect(parseExplanation(raw)).toEqual(ok);
  });

  it('cuts each level to the maximum length', () => {
    const long = { ...ok, simple: 'a'.repeat(MAX_LEVEL_CHARS + 500) };
    expect(parseExplanation(JSON.stringify(long)).simple).toHaveLength(MAX_LEVEL_CHARS);
  });

  it.each([
    ['not json', 'hola'],
    ['missing field', JSON.stringify({ simple: 'x' })],
    ['bad confidence', JSON.stringify({ ...ok, confidence: 'super' })],
    ['empty text', JSON.stringify({ ...ok, simple: '   ' })],
  ])('throws AI_BAD_OUTPUT on %s', (_name, raw) => {
    expect(() => parseExplanation(raw)).toThrow(
      expect.objectContaining({ code: 'AI_BAD_OUTPUT' }) as AiError,
    );
  });
});
