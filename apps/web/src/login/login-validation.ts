export type LoginField = 'username' | 'password' | 'code';

export interface LoginValues {
  username: string;
  password: string;
  code: string;
}

/** Order the fields appear on the page: the first invalid one gets the focus. */
export const LOGIN_FIELDS: readonly LoginField[] = ['username', 'password', 'code'];

/** Translation key of the problem with each field; a valid field has no entry. */
export function validateLogin(values: LoginValues): Partial<Record<LoginField, string>> {
  const errors: Partial<Record<LoginField, string>> = {};
  if (values.username.trim() === '') errors.username = 'login.errors.usernameRequired';
  if (values.password === '') errors.password = 'login.errors.passwordRequired';
  if (!/^\d{6}$/.test(values.code)) errors.code = 'login.errors.codeInvalid';
  return errors;
}
