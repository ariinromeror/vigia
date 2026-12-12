import { useId } from 'react';

interface Props {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** On/off setting that applies at once (DESIGN.md Switch). The label is visible and names the control. */
export function Switch({ label, hint, checked, onChange }: Props) {
  const labelId = useId();
  return (
    <div className="switch-row">
      <span className="switch-text">
        <span className="switch-label" id={labelId}>
          {label}
        </span>
        {hint && <span className="meta">{hint}</span>}
      </span>
      <button
        type="button"
        className="switch"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        onClick={() => {
          onChange(!checked);
        }}
      >
        <span className="switch-thumb" />
      </button>
    </div>
  );
}
