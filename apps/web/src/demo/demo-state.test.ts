import { describe, expect, it } from 'vitest';
import { DEMO_PROBLEM_IDS } from './data/problems.ts';
import { createDemoState } from './demo-state.ts';

const NOW = Date.UTC(2026, 11, 14, 10, 7, 13);

describe('createDemoState', () => {
  it('starts with the demo data of every topic', () => {
    const state = createDemoState(() => NOW);
    expect(state.problems.map((problem) => problem.id)).toEqual([...DEMO_PROBLEM_IDS]);
    expect(state.alertRules.length).toBeGreaterThan(0);
    expect(state.checks).toHaveLength(1);
    expect(state.maintenance).toEqual([]);
    expect(state.notify.enabled).toBe(true);
    expect(state.connections.map((connection) => connection.provider)).toEqual(['groq']);
    expect(state.pushDevices).toEqual([]);
    expect(state.notes.has(DEMO_PROBLEM_IDS[0])).toBe(true);
  });

  it('starts the AI texts in the language of the visitor', () => {
    expect(createDemoState(() => NOW, 'en').ai.language).toBe('en');
    expect(createDemoState(() => NOW).ai.language).toBe('es');
  });

  it('keeps the first problem note flag in step with the notes', () => {
    const state = createDemoState(() => NOW);
    expect(state.problems[0]?.hasNote).toBe(true);
    expect(state.problems[1]?.hasNote).toBe(false);
  });

  it('two states do not share anything', () => {
    const first = createDemoState(() => NOW);
    const second = createDemoState(() => NOW);
    first.alertRules = first.alertRules.map((rule) => ({ ...rule, enabled: false }));
    first.notes.clear();
    expect(second.alertRules[0]?.enabled).toBe(true);
    expect(second.notes.size).toBe(1);
  });

  it('reads the clock when it is created, not before', () => {
    let calls = 0;
    createDemoState(() => {
      calls += 1;
      return NOW;
    });
    expect(calls).toBeGreaterThan(0);
  });
});
