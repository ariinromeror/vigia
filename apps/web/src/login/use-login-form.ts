import { useRef, useState, type SyntheticEvent } from 'react';
import { useNavigate } from 'react-router';
import { useSession } from '../session/session-context.ts';
import { toLoginFailure, type LoginFailure } from './login-errors.ts';
import {
  LOGIN_FIELDS,
  validateLogin,
  type LoginField,
  type LoginValues,
} from './login-validation.ts';

const EMPTY: LoginValues = { username: '', password: '', code: '' };

/** State and behaviour of the login form; login-form.tsx only draws it. */
export function useLoginForm() {
  const { signIn } = useSession();
  const navigate = useNavigate();
  const [values, setValues] = useState<LoginValues>(EMPTY);
  const [shown, setShown] = useState<readonly LoginField[]>([]);
  const [failure, setFailure] = useState<LoginFailure | null>(null);
  const [pending, setPending] = useState(false);
  const inputs = useRef<Partial<Record<LoginField, HTMLInputElement | null>>>({});

  const problems = validateLogin(values);
  const errors = Object.fromEntries(shown.map((field) => [field, problems[field]]));

  function register(field: LoginField) {
    return (element: HTMLInputElement | null) => {
      inputs.current[field] = element;
    };
  }

  /** An error disappears as soon as the user edits that field. */
  function edit(field: LoginField, raw: string) {
    const value = field === 'code' ? raw.replace(/\D/g, '').slice(0, 6) : raw;
    setValues((current) => ({ ...current, [field]: value }));
    setShown((current) => current.filter((name) => name !== field));
  }

  function leave(field: LoginField) {
    setShown((current) => (current.includes(field) ? current : [...current, field]));
  }

  async function send() {
    setPending(true);
    setFailure(null);
    try {
      await signIn({ username: values.username, password: values.password, totp: values.code });
      void navigate('/', { replace: true });
    } catch (error) {
      const found = toLoginFailure(error);
      setFailure(found);
      if (found.kind === 'invalid') {
        setValues((current) => ({ ...current, code: '' }));
        inputs.current.code?.focus();
      }
    } finally {
      setPending(false);
    }
  }

  function submit(event: SyntheticEvent) {
    event.preventDefault();
    if (pending) return;
    const firstInvalid = LOGIN_FIELDS.find((field) => problems[field]);
    if (firstInvalid) {
      setShown(LOGIN_FIELDS);
      inputs.current[firstInvalid]?.focus();
      return;
    }
    void send();
  }

  return { values, errors, failure, setFailure, pending, register, edit, leave, submit };
}
