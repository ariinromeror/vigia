import { Icon } from '../icons/icon.tsx';

/** The error line of a field, with its icon (never colour alone). Announced when it appears. */
export function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p className="field-error" id={id} role="alert">
      <Icon name="bad" small />
      {children}
    </p>
  );
}
