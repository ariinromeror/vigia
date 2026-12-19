import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { configureApi } from '../../api/api-fetch.ts';
import { callsTo } from '../../test/fetch-mock.ts';
import { freezeNow, renderSettings } from '../settings-test-helpers.tsx';
import { MAC, PHONE, section } from './access-test-helpers.tsx';

freezeNow();

describe('settings access: removing', () => {
  it('removing another device reloads the list', async () => {
    const user = userEvent.setup();
    let removed = false;
    const { fetchMock } = renderSettings({
      'GET /api/passkeys': () => ({
        status: 200,
        body: { items: removed ? [PHONE] : [MAC, PHONE] },
      }),
      [`DELETE /api/passkeys/${MAC.id}`]: () => {
        removed = true;
        return { status: 204 };
      },
    });
    await user.click(await section().findByRole('button', { name: 'Quitar Mac' }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent('¿Quitar «Mac», añadido el 20 nov?');
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Quitar' }),
    );
    await vi.waitFor(() => {
      expect(section().queryByText('Mac', { selector: '.device-name' })).not.toBeInTheDocument();
    });
    expect(callsTo(fetchMock, `DELETE /api/passkeys/${MAC.id}`)).toHaveLength(1);
  });

  it('removing the device in use warns and then goes back to the sign-in', async () => {
    const user = userEvent.setup();
    const navigate = vi.fn();
    configureApi({ navigate, clearSession: vi.fn() });
    renderSettings({
      'GET /api/passkeys': () => ({ status: 200, body: { items: [PHONE] } }),
      [`DELETE /api/passkeys/${PHONE.id}`]: () => ({ status: 204 }),
    });
    await user.click(await section().findByRole('button', { name: 'Quitar iPhone' }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent('tu sesión se cerrará ahora');
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Quitar' }),
    );
    await vi.waitFor(() => {
      expect(navigate).toHaveBeenCalledWith('/login?expired=1');
    });
  });
});
