import type { CheckKind } from '@vigia/shared';

export interface WebFormValues {
  name: string;
  url: string;
  kind: CheckKind;
  intervalS: number;
  appName: string;
}

export type WebFormField = 'name' | 'url' | 'interval';
export type WebFormErrorCode =
  'nameRequired' | 'nameTooLong' | 'nameNoSlug' | 'urlInvalid' | 'intervalRenderMin';
export type WebFormErrors = Partial<Record<WebFormField, WebFormErrorCode>>;

/** Options of the "Cada cuánto" select, in seconds. */
export const INTERVAL_OPTIONS = [60, 120, 300, 600, 900, 1800, 3600, 7200, 21600, 86400] as const;
const RENDER_MIN_S = 600;
const NAME_MAX = 40;

export function defaultInterval(kind: CheckKind): number {
  return kind === 'render' ? 3600 : 60;
}

/** Lowercase, spaces to "-", only [a-z0-9_.-], starting with a letter or digit. */
export function slugify(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9_.-]/g, '')
    .replace(/^[^a-z0-9]+/, '');
}

function isHttpUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

/** The app name sent to the API: the chosen app, or a slug for a Render web without one. */
export function resolveAppName(values: WebFormValues): string {
  if (values.appName !== '') return values.appName;
  return values.kind === 'render' ? slugify(values.name) : '';
}

export function validateField(field: WebFormField, values: WebFormValues): WebFormErrorCode | null {
  if (field === 'name') {
    const name = values.name.trim();
    if (name === '') return 'nameRequired';
    if (name.length > NAME_MAX) return 'nameTooLong';
    if (values.kind === 'render' && resolveAppName(values) === '') return 'nameNoSlug';
    return null;
  }
  if (field === 'url') return isHttpUrl(values.url.trim()) ? null : 'urlInvalid';
  return values.kind === 'render' && values.intervalS < RENDER_MIN_S ? 'intervalRenderMin' : null;
}

export function validateAll(values: WebFormValues): WebFormErrors {
  const errors: WebFormErrors = {};
  for (const field of ['name', 'url', 'interval'] as const) {
    const code = validateField(field, values);
    if (code) errors[field] = code;
  }
  return errors;
}
