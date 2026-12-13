import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { callsTo } from '../../test/fetch-mock.ts';
import { jsonBody, renderSettings } from '../settings-test-helpers.tsx';

const FAKE_KEY = 'gsk_TESTONLY00000000000000000000';
const SAVED = { provider: 'groq', last4: '4f2a', updatedAt: '2026-12-13T10:00:00.000Z' };
const AI = { status: 200, body: { language: 'es', summary: false, latest: null } };

const empty = { 'GET /api/settings/connections': () => ({ status: 200, body: [] }), 'GET /api/settings/ai': () => AI };

/** Types the fake key in the first (Groq) form and confirms with `code` in the dialog. */
async function pasteAndConfirm(code: string) {
  const field = (await screen.findAllByLabelText('Pega la clave'))[0] as HTMLInputElement;
  await userEvent.type(field, FAKE_KEY);
  await userEvent.click(screen.getAllByRole('button', { name: 'Guardar clave' })[0] as HTMLElement);
  const dialog = await screen.findByRole('dialog');
  await userEvent.type(within(dialog).getByLabelText(/código/i), code);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar clave' }));
}

it('pasted key field is cleared after saving', async () => {
  let saved = false;
  const { fetchMock } = renderSettings({
    ...empty,
    'GET /api/settings/connections': () => ({ status: 200, body: saved ? [SAVED] : [] }),
    'PUT /api/settings/connections/groq': () => {
      saved = true;
      return { status: 200, body: SAVED };
    },
  });
  await pasteAndConfirm('123456');
  await waitFor(() => {
    expect(screen.queryByDisplayValue(FAKE_KEY)).toBeNull();
  });
  expect(await screen.findByTestId('last4-groq')).toHaveTextContent('4f2a');
  expect(jsonBody(callsTo(fetchMock, 'PUT /api/settings/connections/groq')[0]?.[1])).toEqual({
    key: FAKE_KEY,
    code: '123456',
  });
});

it('last 4 only is shown', async () => {
  renderSettings({ ...empty, 'GET /api/settings/connections': () => ({ status: 200, body: [SAVED] }) });
  const line = await screen.findByTestId('last4-groq');
  expect(line).toHaveTextContent('termina en 4f2a');
  expect(document.body.textContent).not.toContain('gsk_');
  expect(screen.queryByDisplayValue(/gsk_/)).toBeNull();
});

it('a wrong code shows its message and keeps the session', async () => {
  renderSettings({
    ...empty,
    'PUT /api/settings/connections/groq': () => ({ status: 401, body: { error: 'CONNECTION_CODE_INVALID' } }),
  });
  await pasteAndConfirm('000000');
  expect(await screen.findByText(/El código no es correcto/)).toBeInTheDocument();
});

it('test button says the key works', async () => {
  renderSettings({
    ...empty,
    'GET /api/settings/connections': () => ({ status: 200, body: [SAVED] }),
    'POST /api/settings/connections/groq/test': () => ({ status: 200, body: { ok: true } }),
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Probar' }));
  expect(await screen.findByText('La clave funciona.')).toBeInTheDocument();
});

it('summary switch saves at once', async () => {
  const { fetchMock } = renderSettings({
    ...empty,
    'PUT /api/settings/ai': () => ({ status: 200, body: { language: 'es', summary: true, latest: null } }),
  });
  await userEvent.click(await screen.findByRole('switch', { name: 'Resumen diario' }));
  expect(jsonBody(callsTo(fetchMock, 'PUT /api/settings/ai')[0]?.[1])).toEqual({ summary: true });
});
