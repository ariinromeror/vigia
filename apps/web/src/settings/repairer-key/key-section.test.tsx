import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { callsTo } from '../../test/fetch-mock.ts';
import { freezeNow, jsonBody, renderSettings } from '../settings-test-helpers.tsx';

freezeNow();

const LIST = 'GET /api/settings/repairer-keys';
const CREATE = 'POST /api/settings/repairer-keys';
const REVOKE = 'DELETE /api/settings/repairer-keys/0f0d3f3e-6a47-4f4e-9a52-7e2f8f7d1a09';
const KEY_ID = '0f0d3f3e-6a47-4f4e-9a52-7e2f8f7d1a09';
const SECRET = 'vgr_TESTONLYnotarealkeyTESTONLYnotarealkey123';
const ACTIVE = {
  id: KEY_ID,
  prefix: 'vgr_TEST',
  createdAt: new Date(2026, 10, 20, 9, 0).toISOString(),
  lastUsedAt: null,
  revokedAt: null,
};
const withKey = { [LIST]: () => ({ status: 200, body: { items: [ACTIVE] } }) };
const created = { [CREATE]: () => ({ status: 201, body: { id: KEY_ID, key: SECRET, prefix: 'vgr_TEST' } }) };
const section = () => within(screen.getByRole('region', { name: 'Llave del Reparador' }));

async function makeKey(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await section().findByRole('button', { name: 'Crear llave' }));
  await user.type(screen.getByLabelText('Código de 6 cifras'), '123456');
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Crear llave' }));
}

describe('settings: repairer key', () => {
  it('without a key, offers to create one', async () => {
    renderSettings();
    expect(await section().findByText('Aún no hay llave')).toBeInTheDocument();
    expect(section().queryByRole('button', { name: 'Anular' })).toBeNull();
  });

  it('with a key, shows only its prefix', async () => {
    renderSettings(withKey);
    expect(await section().findByText('vgr_TEST…')).toBeInTheDocument();
    expect(section().getByRole('button', { name: 'Anular' })).toBeInTheDocument();
  });

  it('sends the code, shows the key once and asks to copy it', async () => {
    const user = userEvent.setup();
    const { fetchMock } = renderSettings(created);
    await makeKey(user);
    expect(jsonBody(callsTo(fetchMock, CREATE)[0]?.[1])).toEqual({ code: '123456' });
    expect(await screen.findByText(SECRET)).toBeInTheDocument();
    expect(screen.getByText('No se volverá a enseñar.')).toBeInTheDocument();
  });

  it('after closing the dialog the key is nowhere in the document', async () => {
    const user = userEvent.setup();
    renderSettings(created);
    await makeKey(user);
    await screen.findByText(SECRET);
    await user.click(screen.getByRole('button', { name: 'Ya la he copiado' }));
    expect(screen.queryByText(SECRET)).toBeNull();
    expect(document.body.textContent).not.toContain(SECRET);
  });

  it('copies the key to the clipboard', async () => {
    const user = userEvent.setup();
    renderSettings(created);
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    await makeKey(user);
    await screen.findByText(SECRET);
    await user.click(screen.getByRole('button', { name: 'Copiar' }));
    expect(writeText).toHaveBeenCalledWith(SECRET);
  });

  it('revoking names the key and calls DELETE only after confirming', async () => {
    const user = userEvent.setup();
    const { fetchMock } = renderSettings({ ...withKey, [REVOKE]: () => ({ status: 204 }) });
    await user.click(await section().findByRole('button', { name: 'Anular' }));
    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toHaveTextContent('¿Anular la llave vgr_TEST?');
    expect(callsTo(fetchMock, REVOKE)).toHaveLength(0);
    await user.click(within(dialog).getByRole('button', { name: 'Anular llave' }));
    expect(callsTo(fetchMock, REVOKE)).toHaveLength(1);
  });

  it('keeping the key closes the dialog without calling DELETE', async () => {
    const user = userEvent.setup();
    const { fetchMock } = renderSettings(withKey);
    await user.click(await section().findByRole('button', { name: 'Anular' }));
    await user.click(screen.getByRole('button', { name: 'Mantener llave' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(callsTo(fetchMock, REVOKE)).toHaveLength(0);
  });
});
