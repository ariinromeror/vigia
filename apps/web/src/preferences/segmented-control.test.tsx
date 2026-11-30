import { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SegmentedControl } from './segmented-control.tsx';

const OPTIONS = [
  { value: 'a', label: 'Alfa' },
  { value: 'b', label: 'Beta' },
  { value: 'c', label: 'Gamma', lang: 'en' },
];

function Harness({ onChange }: { onChange?: (v: string) => void }) {
  const [value, setValue] = useState('a');
  return (
    <SegmentedControl
      label="Letras"
      options={OPTIONS}
      value={value}
      onChange={(v) => {
        setValue(v);
        onChange?.(v);
      }}
    />
  );
}

describe('SegmentedControl', () => {
  it('is a radiogroup named by its label with one radio per option', () => {
    render(<Harness />);
    expect(screen.getByRole('radiogroup', { name: 'Letras' })).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
  });
  it('marks only the selected radio as checked and tabbable', () => {
    render(<Harness />);
    expect(screen.getByRole('radio', { name: 'Alfa' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Beta' })).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('radio', { name: 'Alfa' })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('radio', { name: 'Beta' })).toHaveAttribute('tabindex', '-1');
  });
  it('sets the lang attribute of an option', () => {
    render(<Harness />);
    expect(screen.getByRole('radio', { name: 'Gamma' })).toHaveAttribute('lang', 'en');
  });
  it('calls onChange when a radio is clicked', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Beta' }));
    expect(onChange).toHaveBeenCalledWith('b');
  });
  it.each(['{ArrowRight}', '{ArrowDown}'])(
    '%s moves focus and selection to the next',
    async (key) => {
      render(<Harness />);
      screen.getByRole('radio', { name: 'Alfa' }).focus();
      await userEvent.keyboard(key);
      expect(screen.getByRole('radio', { name: 'Beta' })).toHaveFocus();
      expect(screen.getByRole('radio', { name: 'Beta' })).toHaveAttribute('aria-checked', 'true');
    },
  );
  it.each(['{ArrowLeft}', '{ArrowUp}'])('%s wraps from the first to the last', async (key) => {
    render(<Harness />);
    screen.getByRole('radio', { name: 'Alfa' }).focus();
    await userEvent.keyboard(key);
    expect(screen.getByRole('radio', { name: 'Gamma' })).toHaveFocus();
    expect(screen.getByRole('radio', { name: 'Gamma' })).toHaveAttribute('aria-checked', 'true');
  });
  it('ArrowRight wraps from the last to the first', async () => {
    render(<Harness />);
    screen.getByRole('radio', { name: 'Alfa' }).focus();
    await userEvent.keyboard('{End}{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Alfa' })).toHaveFocus();
  });
  it('Home and End jump to the first and last option', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    screen.getByRole('radio', { name: 'Alfa' }).focus();
    await userEvent.keyboard('{End}');
    expect(screen.getByRole('radio', { name: 'Gamma' })).toHaveFocus();
    await userEvent.keyboard('{Home}');
    expect(screen.getByRole('radio', { name: 'Alfa' })).toHaveFocus();
    expect(onChange).toHaveBeenLastCalledWith('a');
  });
});
