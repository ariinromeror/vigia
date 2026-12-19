import type { Ref } from 'react';
import type { FieldControl } from './field.tsx';

interface Props {
  control: FieldControl;
  value: string;
  inputRef: Ref<HTMLInputElement>;
  onChange: (value: string) => void;
  onBlur: () => void;
}

const DIGITS = 6;

/**
 * Six drawn boxes (hidden from screen readers) with ONE real, transparent field on top.
 * Typing, pasting and the one-time-code autofill all go to that field.
 */
export function CodeBoxes({ control, value, inputRef, onChange, onBlur }: Props) {
  const active = Math.min(value.length, DIGITS - 1);
  return (
    <div className="faro-boxes">
      {Array.from({ length: DIGITS }, (_, position) => (
        <i
          key={position}
          className={position === active ? 'faro-on' : undefined}
          aria-hidden="true"
        >
          {value[position] ?? ''}
        </i>
      ))}
      <input
        {...control}
        ref={inputRef}
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={DIGITS}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        onBlur={onBlur}
      />
    </div>
  );
}
