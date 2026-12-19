import { useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../icons/icon.tsx';
import type { FieldControl } from '../login/field.tsx';

interface Props {
  control: FieldControl;
  value: string;
  inputRef: Ref<HTMLInputElement>;
  onChange: (value: string) => void;
  onBlur: () => void;
  /** `new-password` when choosing a password (the first-time wizard); otherwise the browser fills it in. */
  autoComplete?: 'current-password' | 'new-password';
}

/** Password box with a button that shows or hides what was typed. */
export function PasswordInput({
  control,
  value,
  inputRef,
  onChange,
  onBlur,
  autoComplete = 'current-password',
}: Props) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  return (
    <div className="input-wrap">
      <input
        {...control}
        ref={inputRef}
        className="input"
        name="password"
        type={visible ? 'text' : 'password'}
        autoComplete={autoComplete}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        onBlur={onBlur}
      />
      <button
        type="button"
        className="btn btn-icon btn-quiet"
        aria-label={visible ? t('login.hidePassword') : t('login.showPassword')}
        aria-pressed={visible}
        onClick={() => {
          setVisible((current) => !current);
        }}
      >
        <Icon name="eye" />
      </button>
    </div>
  );
}
