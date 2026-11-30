import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { Field } from './field.tsx';
import { LoginNotices } from './login-notices.tsx';
import { PasswordInput } from './password-input.tsx';
import { useLoginForm } from './use-login-form.ts';

export function LoginForm() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const form = useLoginForm();
  const message = (key: string | undefined) => (key ? t(key) : undefined);

  return (
    <form className="card auth-card" noValidate onSubmit={form.submit}>
      <h1>{t('login.title')}</h1>
      <LoginNotices expired={params.get('expired') === '1'} failure={form.failure} />

      <Field id="login-username" label={t('login.username')} error={message(form.errors.username)}>
        {(control) => (
          <input
            {...control}
            ref={form.register('username')}
            className="input"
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

      <Field id="login-password" label={t('login.password')} error={message(form.errors.password)}>
        {(control) => (
          <PasswordInput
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

      <Field
        id="login-code"
        label={t('login.code')}
        hint={t('login.codeHint')}
        error={message(form.errors.code)}
      >
        {(control) => (
          <input
            {...control}
            ref={form.register('code')}
            className="input input--code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={form.values.code}
            onChange={(event) => {
              form.edit('code', event.target.value);
            }}
            onBlur={() => {
              form.leave('code');
            }}
          />
        )}
      </Field>

      <button
        type="submit"
        className="btn btn-primary btn-block"
        disabled={form.pending}
        aria-busy={form.pending}
      >
        {t('login.submit')}
      </button>
    </form>
  );
}
