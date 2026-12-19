import { useId, useRef, type KeyboardEvent } from 'react';

export interface SegmentOption {
  value: string;
  label: string;
  lang?: string;
}

interface Props {
  label: string;
  options: readonly SegmentOption[];
  value: string;
  onChange: (value: string) => void;
  /** Fill the whole row, as in the menu. */
  fill?: boolean;
}

const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** Radio-group look-alike buttons: one tab stop, arrows/Home/End move focus and selection. */
export function SegmentedControl({ label, options, value, onChange, fill = false }: Props) {
  const labelId = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  function select(index: number) {
    const option = options[(index + options.length) % options.length];
    if (!option) return;
    onChange(option.value);
    buttons.current[options.indexOf(option)]?.focus();
  }

  function handleKeyDown(event: KeyboardEvent) {
    const current = options.findIndex((option) => option.value === value);
    const step = STEP[event.key];
    if (step !== undefined) select(current + step);
    else if (event.key === 'Home') select(0);
    else if (event.key === 'End') select(options.length - 1);
    else return;
    event.preventDefault();
  }

  return (
    <div className="pref">
      <span className="pref-label" id={labelId}>
        {label}
      </span>
      <div
        className={fill ? 'segmented segmented--fill' : 'segmented'}
        role="radiogroup"
        aria-labelledby={labelId}
        onKeyDown={handleKeyDown}
      >
        {options.map((option, index) => (
          <button
            key={option.value}
            ref={(element) => {
              buttons.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={option.value === value}
            tabIndex={option.value === value ? 0 : -1}
            lang={option.lang}
            onClick={() => {
              onChange(option.value);
            }}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
