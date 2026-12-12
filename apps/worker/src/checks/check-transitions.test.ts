import { describe, expect, it } from 'vitest';
import { detectCheckTransition } from './check-transitions.ts';

describe('detectCheckTransition', () => {
  it('entering down opens', () => {
    expect(detectCheckTransition('up', 'down')).toBe('opened');
    expect(detectCheckTransition(null, 'down')).toBe('opened');
  });

  it('leaving down closes', () => {
    expect(detectCheckTransition('down', 'up')).toBe('closed');
    expect(detectCheckTransition('down', 'asleep')).toBe('closed');
  });

  it('asleep does not open', () => {
    expect(detectCheckTransition('up', 'asleep')).toBeNull();
    expect(detectCheckTransition(null, 'asleep')).toBeNull();
  });

  it('staying in the same state does nothing', () => {
    expect(detectCheckTransition('down', 'down')).toBeNull();
    expect(detectCheckTransition('up', 'up')).toBeNull();
    expect(detectCheckTransition(null, 'up')).toBeNull();
  });
});
