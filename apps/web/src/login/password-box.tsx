import { useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import type { FieldControl } from './field.tsx';

interface Props {
  control: FieldControl;
  value: string;
  inputRef: Ref<HTMLInputElement>;
  onChange: (value: string) => void;
  onBlur: () => void;
}

/** Password box of the lighthouse login, with a text button that shows or hides what was typed. */
export function PasswordBox({ control, value, inputRef, onChange, onBlur }: Props) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  return (
    <div className="faro-row">
      <input
        {...control}
        ref={inputRef}
        name="password"
        type={visible ? 'text' : 'password'}
        autoComplete="current-password"
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        onBlur={onBlur}
      />
      <button
        type="button"
        className="faro-see"
        aria-label={visible ? t('login.hidePassword') : t('login.showPassword')}
        aria-pressed={visible}
        onClick={() => {
          setVisible((current) => !current);
        }}
      >
        {visible ? t('login.hide') : t('login.see')}
      </button>
    </div>
  );
}
