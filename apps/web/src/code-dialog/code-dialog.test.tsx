import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from '../api/api-fetch.ts';
import { CodeDialog } from './code-dialog.tsx';

function Harness({ onConfirm }: { onConfirm: (code: string) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
        }}
      >
        Abrir
      </button>
      {open && (
        <CodeDialog
          title="Reiniciar nube"
          text="Texto"
          confirmLabel="Reiniciar nube"
          onConfirm={onConfirm}
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </>
  );
}

async function open(onConfirm: (code: string) => Promise<void> = () => Promise.resolve()) {
  const user = userEvent.setup();
  render(<Harness onConfirm={onConfirm} />);
  await user.click(screen.getByRole('button', { name: 'Abrir' }));
  return user;
}

describe('CodeDialog', () => {
  it('button is disabled until six digits', async () => {
    const user = await open();
    const field = screen.getByLabelText('Código de 6 cifras');
    expect(field).toHaveFocus();
    const button = screen.getByRole('button', { name: 'Reiniciar nube' });
    expect(button).toBeDisabled();
    await user.type(field, '12345');
    expect(button).toBeDisabled();
    await user.type(field, '6');
    expect(button).toBeEnabled();
  });

  it('letters are ignored', async () => {
    const user = await open();
    const field = screen.getByLabelText('Código de 6 cifras');
    await user.type(field, 'a1b2c3d');
    expect(field).toHaveValue('123');
  });

  it('escape closes and focus returns', async () => {
    const user = await open();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir' })).toHaveFocus();
  });

  it('tab stays inside the dialog: from the last button to the first, and back with shift', async () => {
    const user = await open();
    await user.type(screen.getByLabelText('Código de 6 cifras'), '123456');
    const confirm = screen.getByRole('button', { name: 'Reiniciar nube' });
    confirm.focus();
    await user.tab();
    expect(screen.getByLabelText('Código de 6 cifras')).toHaveFocus();
    await user.tab({ shift: true });
    expect(confirm).toHaveFocus();
  });

  it('dialog shows error and keeps the code field', async () => {
    const onConfirm = vi.fn(() => Promise.reject(new ApiRequestError(401, 'ACTION_CODE_INVALID')));
    const user = await open(onConfirm);
    const field = screen.getByLabelText('Código de 6 cifras');
    await user.type(field, '123456');
    await user.click(screen.getByRole('button', { name: 'Reiniciar nube' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('El código no es correcto');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(field).toHaveValue('');
    expect(field).toHaveFocus();
  });

  it('enter confirms', async () => {
    const onConfirm = vi.fn(() => Promise.resolve());
    const user = await open(onConfirm);
    await user.type(screen.getByLabelText('Código de 6 cifras'), '123456{Enter}');
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith('123456');
  });
});
