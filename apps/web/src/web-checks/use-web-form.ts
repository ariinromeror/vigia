import { useState } from 'react';
import type { CheckKind } from '@vigia/shared';
import { apiFetch, ApiRequestError } from '../api/api-fetch.ts';
import {
  defaultInterval,
  resolveAppName,
  validateAll,
  validateField,
  type WebFormErrors,
  type WebFormField,
  type WebFormValues,
} from './web-form-validation.ts';

export type SaveError = 'invalid' | 'network' | 'generic';

function toSaveError(error: unknown): SaveError {
  if (error instanceof ApiRequestError) {
    if (error.code === 'CHECK_INVALID') return 'invalid';
    if (error.status === 0) return 'network';
  }
  return 'generic';
}

/** Body of POST /api/checks (timeoutS is left to the server default). */
interface CheckBody {
  name: string;
  url: string;
  kind: CheckKind;
  intervalS: number;
  appName?: string;
}

function toInput(values: WebFormValues): CheckBody {
  const appName = resolveAppName(values);
  return {
    name: values.name.trim(),
    url: values.url.trim(),
    kind: values.kind,
    intervalS: values.intervalS,
    ...(appName !== '' && { appName }),
  };
}

/** State, validation (on blur and on save) and the POST of the "Añadir web" form. */
export function useWebForm(onSaved: () => void) {
  const [values, setValues] = useState<WebFormValues>({
    name: '',
    url: '',
    kind: 'container',
    intervalS: defaultInterval('container'),
    appName: '',
  });
  const [intervalTouched, setIntervalTouched] = useState(false);
  const [errors, setErrors] = useState<WebFormErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<SaveError | null>(null);

  function revalidate(next: WebFormValues) {
    setErrors((current) => {
      const updated: WebFormErrors = {};
      for (const field of Object.keys(current) as WebFormField[]) {
        const code = validateField(field, next);
        if (code) updated[field] = code;
      }
      return updated;
    });
  }

  function change(patch: Partial<WebFormValues>) {
    const next = { ...values, ...patch };
    if (patch.intervalS !== undefined) setIntervalTouched(true);
    else if (patch.kind !== undefined && !intervalTouched)
      next.intervalS = defaultInterval(next.kind);
    setValues(next);
    revalidate(next);
  }

  function setKind(kind: string) {
    change({ kind: kind as CheckKind });
  }

  function blur(field: WebFormField) {
    const code = validateField(field, values);
    setErrors((current) => {
      const others = Object.entries(current).filter(([key]) => key !== field);
      const updated: WebFormErrors = Object.fromEntries(others);
      if (code) updated[field] = code;
      return updated;
    });
  }

  async function submit() {
    const found = validateAll(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    setSaveError(null);
    try {
      await apiFetch('/api/checks', { method: 'POST', body: JSON.stringify(toInput(values)) });
      onSaved();
    } catch (error) {
      setSaveError(toSaveError(error));
      setSaving(false);
    }
  }

  return { values, errors, saving, saveError, change, setKind, blur, submit };
}
