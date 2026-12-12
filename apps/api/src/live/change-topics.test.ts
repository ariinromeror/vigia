import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LiveServerMessage } from '@vigia/shared';
import { createChangeHub } from './change-hub.ts';
import { createChangeTopics } from './change-topics.ts';

describe('change topics', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('burst of notifies sends one message', () => {
    const hub = createChangeHub();
    const send = vi.fn<(m: LiveServerMessage) => void>();
    const topics = createChangeTopics(hub, send);
    topics.subscribe('problems');
    hub.notify('problems');
    hub.notify('problems');
    hub.notify('problems');
    expect(send).not.toHaveBeenCalled();
    vi.advanceTimersByTime(500);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({ type: 'problems-changed' });
  });

  it('unsubscribe and dispose cancel pending messages', () => {
    const hub = createChangeHub();
    const send = vi.fn<(m: LiveServerMessage) => void>();
    const topics = createChangeTopics(hub, send);
    topics.subscribe('timeline');
    hub.notify('timeline');
    topics.dispose();
    vi.advanceTimersByTime(1000);
    expect(send).not.toHaveBeenCalled();
  });
});
