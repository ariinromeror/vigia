import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { Field } from './field.tsx';
import { LoginNotices } from './login-notices.tsx';
import { CodeBoxes } from './code-boxes.tsx';
import { EnterButton } from './enter-button.tsx';
import { FaceEntry } from './face-entry.tsx';
import { DoorIcon, FaceIcon } from './faro/faro-icons.tsx';
import { PasswordBox } from './password-box.tsx';
import { useFaceEntry } from './use-face-entry.ts';
import { useLoginForm } from './use-login-form.ts';
import { useLoginMethod } from './use-login-method.ts';

export function LoginForm() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const formRef = useRef<HTMLFormElement>(null);
  const form = useLoginForm();
  const { method, canUsePasskey, show } = useLoginMethod(formRef);
  const face = useFaceEntry({
    setFailure: form.setFailure,
    onUnknownKey: () => {
      show('password');
    },
  });
  const message = (key: string | undefined) => (key ? t(key) : undefined);

  return (
    <form ref={formRef} className="faro-form" noValidate onSubmit={form.submit}>
      <h1>{t('login.title')}</h1>
      <LoginNotices expired={params.get('expired') === '1'} failure={form.failure} />

      {method === 'loading' && <div className="faro-slot" aria-hidden="true" />}
      {method === 'passkey' && (
        <FaceEntry
          busy={face.pending}
          onStart={() => void face.start()}
          onUsePassword={() => {
            show('password');
          }}
        />
      )}
      {method === 'password' && (
        <>
          <Field
            id="login-username"
            label={t('login.username')}
            error={message(form.errors.username)}
          >
            {(control) => (
              <input
                {...control}
                ref={form.register('username')}
                name="username"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={form.values.username}
                onChange={(event) => {
                  form.edit('username', event.target.value);
                }}
                onBlur={() => {
                  form.leave('username');
                }}
              />
            )}
          </Field>

          <Field
            id="login-password"
            label={t('login.password')}
            error={message(form.errors.password)}
          >
            {(control) => (
              <PasswordBox
                control={control}
                inputRef={form.register('password')}
                value={form.values.password}
                onChange={(value) => {
                  form.edit('password', value);
                }}
                onBlur={() => {
                  form.leave('password');
                }}
              />
            )}
          </Field>

          <Field id="login-code" label={t('login.code')} error={message(form.errors.code)}>
            {(control) => (
              <CodeBoxes
                control={control}
                inputRef={form.register('code')}
                value={form.values.code}
                onChange={(value) => {
                  form.edit('code', value);
                }}
                onBlur={() => {
                  form.leave('code');
                }}
              />
            )}
          </Field>

          <EnterButton type="submit" busy={form.pending} icon={<DoorIcon />} />
          {canUsePasskey && (
            <button
              type="button"
              className="faro-other"
              onClick={() => {
                show('passkey');
              }}
            >
              <FaceIcon />
              <span>{t('login.passkey.use')}</span>
            </button>
          )}
        </>
      )}
    </form>
  );
}
