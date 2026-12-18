import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { NoiseRuleView } from '@vigia/shared';
import { expect, it } from 'vitest';
import { callsTo } from '../../test/fetch-mock.ts';
import { jsonBody, renderSettings } from '../settings-test-helpers.tsx';

const PENDING_A: NoiseRuleView = {
  id: '11111111-1111-4111-8111-aaaaaaaaaaaa',
  source: 'container',
  subject: 'nube',
  pattern: 'preview * failed',
  reason: 'Falla cada noche al arrancar',
  status: 'proposed',
  proposedBy: 'claude',
  createdAt: '2026-12-17T10:00:00.000Z',
  approvedAt: null,
  mutedCount: 0,
  lastMutedAt: null,
  problems: 0,
};
const PENDING_B: NoiseRuleView = {
  ...PENDING_A,
  id: '22222222-2222-4222-8222-bbbbbbbbbbbb',
  source: 'journal',
  subject: 'cron',
  pattern: 'session opened *',
  reason: 'Ruido de cron',
};
const ACTIVE: NoiseRuleView = {
  ...PENDING_A,
  id: '33333333-3333-4333-8333-cccccccccccc',
  subject: 'fotos',
  pattern: 'thumb * missing',
  reason: 'Miniaturas que se rehacen',
  status: 'active',
  approvedAt: '2026-12-17T11:00:00.000Z',
  mutedCount: 333,
  lastMutedAt: '2026-12-18T09:00:00.000Z',
  problems: 2,
};

const serve = (items: NoiseRuleView[]) => ({
  'GET /api/noise-rules': () => ({ status: 200, body: { items } }),
});

async function sectionOf() {
  return within(await screen.findByRole('region', { name: 'Reglas de ruido' }));
}

it('shows the waiting rules and the active ones with their numbers', async () => {
  renderSettings(serve([PENDING_A, ACTIVE]));
  const section = await sectionOf();
  expect(await section.findByText('preview * failed')).toBeInTheDocument();
  expect(section.getByText('Falla cada noche al arrancar')).toBeInTheDocument();
  expect(section.getByText('Por aprobar')).toBeInTheDocument();
  expect(section.getByText('Activas')).toBeInTheDocument();
  expect(section.getByText(/Ha callado 333 veces · última hace/)).toBeInTheDocument();
  expect(section.getByText('2 problemas callados')).toBeInTheDocument();
});

it('with no rules it says where they come from', async () => {
  renderSettings(serve([]));
  const section = await sectionOf();
  expect(
    await section.findByText(/No hay reglas de ruido\. Claude las propone cuando ve ruido/),
  ).toBeInTheDocument();
  expect(section.queryByRole('button', { name: 'Aprobar seleccionadas' })).toBeNull();
});

it('a failed load offers to try again', async () => {
  let calls = 0;
  renderSettings({
    'GET /api/noise-rules': () => {
      calls += 1;
      return calls === 1 ? { status: 500 } : { status: 200, body: { items: [PENDING_A] } };
    },
  });
  const section = await sectionOf();
  await userEvent.click(await section.findByRole('button', { name: 'Reintentar' }));
  expect(await section.findByText('preview * failed')).toBeInTheDocument();
});

it('approving needs a ticked rule and asks for one code for all of them', async () => {
  let approved = false;
  const { fetchMock } = renderSettings({
    'GET /api/noise-rules': () => ({
      status: 200,
      body: { items: approved ? [{ ...PENDING_A, status: 'active' }, { ...PENDING_B, status: 'active' }] : [PENDING_A, PENDING_B] },
    }),
    'POST /api/noise-rules/approve': () => {
      approved = true;
      return { status: 200, body: { approved: [PENDING_A.id, PENDING_B.id] } };
    },
  });
  const section = await sectionOf();
  const approve = await section.findByRole('button', { name: 'Aprobar seleccionadas' });
  expect(approve).toBeDisabled();
  await userEvent.click(section.getByRole('checkbox', { name: 'Elegir la regla de nube' }));
  await userEvent.click(section.getByRole('checkbox', { name: 'Elegir la regla de cron' }));
  await userEvent.click(approve);
  const dialog = await screen.findByRole('dialog', { name: 'Aprobar 2 reglas' });
  await userEvent.type(within(dialog).getByLabelText(/código/i), '123456');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Aprobar seleccionadas' }));
  await waitFor(() => {
    expect(callsTo(fetchMock, 'POST /api/noise-rules/approve')).toHaveLength(1);
  });
  expect(jsonBody(callsTo(fetchMock, 'POST /api/noise-rules/approve')[0]?.[1])).toEqual({
    ids: [PENDING_A.id, PENDING_B.id],
    code: '123456',
  });
  await waitFor(() => {
    expect(section.queryByRole('button', { name: 'Aprobar seleccionadas' })).toBeNull();
  });
});

it('a wrong code keeps the dialog open, says why and does not end the session', async () => {
  renderSettings({
    ...serve([PENDING_A]),
    'POST /api/noise-rules/approve': () => ({ status: 401, body: { error: 'NOISE_CODE_INVALID' } }),
  });
  const section = await sectionOf();
  await userEvent.click(await section.findByRole('checkbox', { name: 'Elegir la regla de nube' }));
  await userEvent.click(section.getByRole('button', { name: 'Aprobar seleccionadas' }));
  const dialog = await screen.findByRole('dialog');
  await userEvent.type(within(dialog).getByLabelText(/código/i), '000000');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Aprobar seleccionadas' }));
  expect(await within(dialog).findByText(/El código no es correcto/)).toBeInTheDocument();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});

it('rejecting asks for no code and takes the rule off the list', async () => {
  let rejected = false;
  const { fetchMock } = renderSettings({
    'GET /api/noise-rules': () => ({ status: 200, body: { items: rejected ? [] : [PENDING_A] } }),
    [`POST /api/noise-rules/${PENDING_A.id}/reject`]: () => {
      rejected = true;
      return { status: 204 };
    },
  });
  const section = await sectionOf();
  await userEvent.click(await section.findByRole('button', { name: 'Rechazar' }));
  await waitFor(() => {
    expect(callsTo(fetchMock, `POST /api/noise-rules/${PENDING_A.id}/reject`)).toHaveLength(1);
  });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(await section.findByText(/No hay reglas de ruido/)).toBeInTheDocument();
});

it('removing names the rule, can be cancelled, and then deletes it', async () => {
  let removed = false;
  const { fetchMock } = renderSettings({
    'GET /api/noise-rules': () => ({ status: 200, body: { items: removed ? [] : [ACTIVE] } }),
    [`DELETE /api/noise-rules/${ACTIVE.id}`]: () => {
      removed = true;
      return { status: 204 };
    },
  });
  const section = await sectionOf();
  await userEvent.click(await section.findByRole('button', { name: 'Quitar' }));
  const dialog = await screen.findByRole('alertdialog');
  expect(
    within(dialog).getByText('¿Quitar la regla «thumb * missing»? Lo que callaba volverá a contar.'),
  ).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
  expect(callsTo(fetchMock, `DELETE /api/noise-rules/${ACTIVE.id}`)).toHaveLength(0);
  await userEvent.click(await section.findByRole('button', { name: 'Quitar' }));
  await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Quitar' }));
  await waitFor(() => {
    expect(callsTo(fetchMock, `DELETE /api/noise-rules/${ACTIVE.id}`)).toHaveLength(1);
  });
  expect(await section.findByText(/No hay reglas de ruido/)).toBeInTheDocument();
});
