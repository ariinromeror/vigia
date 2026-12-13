import { renderHook, waitFor, act } from '@testing-library/react';
import { expect, it } from 'vitest';
import { mockApi } from '../test/fetch-mock.ts';
import { backupsBody } from './backups-fixture.ts';
import { useBackups } from './use-backups.ts';

it('loads the overview', async () => {
  const body = backupsBody();
  mockApi({ 'GET /api/backups': () => ({ status: 200, body }) });
  const { result } = renderHook(() => useBackups());
  expect(result.current.data).toBeNull();
  await waitFor(() => {
    expect(result.current.data?.history).toHaveLength(14);
  });
  expect(result.current.failed).toBe(false);
});

it('fails, then recovers on retry', async () => {
  let calls = 0;
  mockApi({
    'GET /api/backups': () => {
      calls += 1;
      return calls === 1 ? { status: 500 } : { status: 200, body: backupsBody() };
    },
  });
  const { result } = renderHook(() => useBackups());
  await waitFor(() => {
    expect(result.current.failed).toBe(true);
  });
  act(() => {
    result.current.retry();
  });
  await waitFor(() => {
    expect(result.current.data).not.toBeNull();
  });
  expect(result.current.failed).toBe(false);
});
