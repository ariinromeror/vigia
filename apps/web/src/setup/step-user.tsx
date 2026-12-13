import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Field } from '../login/field.tsx';
import { PasswordInput } from '../login/password-input.tsx';
import { createSetupUser } from './setup-api.ts';
import { FieldError } from './field-error.tsx';
import { isLocked, setupErrorKey } from './setup-errors.ts';
import { StepForm } from './step-form.tsx';
import { useTouched } from './use-touched.ts';

export interface Account {
  username: string;
  password: string;
  /** What the server already holds, so going Back and forward again keeps the same QR. */
  sent: { username: string; password: string } | null;
}

interface Props {
  account: Account;
  onChange: (account: Account) => void;
  onBack: () => void;
  onNext: () => void;
  onLocked: () => void;
}

const USERNAME = /^[a-zA-Z0-9_.-]{3,32}$/;
type FieldName = 'username' | 'password';

function problem(field: FieldName, account: Account): string | null {
  if (field === 'username')
    return USERNAME.test(account.username.trim()) ? null : 'setup.user.errors.username';
  return account.password.length >= 12 ? null : 'setup.user.errors.password';
}

/** Step 2: the only user of the panel. Errors show after leaving a field, never while typing in it. */
export function StepUser({ account, onChange, onBack, onNext, onLocked }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const touched = useTouched<FieldName>();
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fields: FieldName[] = ['username', 'password'];
  const message = (field: FieldName) => {
    const key = touched.isShown(field) ? problem(field, account) : null;
    return key ? t(key) : undefined;
  };

  function edit(field: FieldName, value: string) {
    touched.edit(field);
    setServerError(null);
    onChange({ ...account, [field]: value });
  }

  function submit() {
    const first = fields.find((field) => problem(field, account));
    if (first) {
      touched.showAll(fields);
      document.getElementById(`${id}-${first}`)?.focus();
      return;
    }
    const username = account.username.trim();
    if (account.sent?.username === username && account.sent.password === account.password) {
      onNext();
      return;
    }
    setBusy(true);
    createSetupUser(username, account.password).then(
      () => {
        onChange({ ...account, username, sent: { username, password: account.password } });
        onNext();
      },
      (error: unknown) => {
        if (isLocked(error)) onLocked();
        else setServerError(setupErrorKey(error));
        setBusy(false);
      },
    );
  }

  return (
    <StepForm
      id="setup-user"
      title={t('setup.user.title')}
      intro={t('setup.user.intro')}
      submitLabel={t('setup.user.submit')}
      busy={busy}
      onSubmit={submit}
      onBack={onBack}
    >
      <Field
        id={`${id}-username`}
        label={t('login.username')}
        hint={message('username') ? undefined : t('setup.user.usernameHint')}
        error={message('username')}
      >
        {(control) => (
          <input
            {...control}
            className="input"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={account.username}
            onChange={(event) => {
              edit('username', event.target.value);
            }}
            onBlur={() => {
              touched.leave('username');
            }}
          />
        )}
      </Field>
      <Field
        id={`${id}-password`}
        label={t('login.password')}
        hint={message('password') ? undefined : t('setup.user.passwordHint')}
        error={message('password')}
      >
        {(control) => (
          <PasswordInput
            control={control}
            inputRef={null}
            autoComplete="new-password"
            value={account.password}
            onChange={(value) => {
              edit('password', value);
            }}
            onBlur={() => {
              touched.leave('password');
            }}
          />
        )}
      </Field>
      {serverError && <FieldError id={`${id}-server`}>{t(serverError)}</FieldError>}
    </StepForm>
  );
}
