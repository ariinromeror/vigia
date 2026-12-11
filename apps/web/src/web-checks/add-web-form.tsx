import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../icons/icon.tsx';
import { SegmentedControl } from '../preferences/segmented-control.tsx';
import type { useWebForm } from './use-web-form.ts';
import { INTERVAL_OPTIONS, type WebFormField } from './web-form-validation.ts';

type Form = ReturnType<typeof useWebForm>;

function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string | undefined;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      {children}
      {error ? (
        <p className="field-error" id={`${id}-err`}>
          <Icon name="bad" small />
          {error}
        </p>
      ) : (
        hint && <p className="field-hint">{hint}</p>
      )}
    </div>
  );
}

/** Fields of the "Añadir web" drawer. Messages show on blur and on save. */
export function AddWebFields({
  form,
  containers,
  firstRef,
}: {
  form: Form;
  containers: string[];
  firstRef: React.RefObject<HTMLInputElement | null>;
}) {
  const { t } = useTranslation();
  const id = useId();
  const { values, errors } = form;
  const message = (field: WebFormField) => {
    const code = errors[field];
    return code ? t(`webChecks.errors.${code}`) : undefined;
  };
  const aria = (field: WebFormField) => ({
    'aria-invalid': errors[field] ? (true as const) : undefined,
    onBlur: () => {
      form.blur(field);
    },
  });
  return (
    <>
      <Field id={`${id}-name`} label={t('webChecks.fields.name')} error={message('name')}>
        <input
          className="input"
          id={`${id}-name`}
          ref={firstRef}
          autoComplete="off"
          value={values.name}
          onChange={(event) => {
            form.change({ name: event.target.value });
          }}
          {...aria('name')}
          aria-describedby={errors.name ? `${id}-name-err` : undefined}
        />
      </Field>
      <Field
        id={`${id}-url`}
        label={t('webChecks.fields.url')}
        error={message('url')}
        hint={t('webChecks.hints.url')}
      >
        <input
          className="input"
          id={`${id}-url`}
          type="url"
          inputMode="url"
          autoComplete="off"
          value={values.url}
          onChange={(event) => {
            form.change({ url: event.target.value });
          }}
          {...aria('url')}
          aria-describedby={errors.url ? `${id}-url-err` : undefined}
        />
      </Field>
      <div className="field">
        <SegmentedControl
          label={t('webChecks.fields.kind')}
          options={[
            { value: 'container', label: t('webChecks.kinds.container') },
            { value: 'render', label: t('webChecks.kinds.render') },
          ]}
          value={values.kind}
          onChange={form.setKind}
        />
        {values.kind === 'render' && <p className="field-hint">{t('webChecks.hints.render')}</p>}
      </div>
      <Field id={`${id}-every`} label={t('webChecks.fields.every')} error={message('interval')}>
        <select
          className="input"
          id={`${id}-every`}
          value={values.intervalS}
          onChange={(event) => {
            form.change({ intervalS: Number(event.target.value) });
          }}
          {...aria('interval')}
          aria-describedby={errors.interval ? `${id}-every-err` : undefined}
        >
          {INTERVAL_OPTIONS.map((seconds) => (
            <option key={seconds} value={seconds}>
              {t(`webChecks.intervals.${String(seconds)}`)}
            </option>
          ))}
        </select>
      </Field>
      <Field id={`${id}-app`} label={t('webChecks.fields.app')}>
        <select
          className="input"
          id={`${id}-app`}
          value={values.appName}
          onChange={(event) => {
            form.change({ appName: event.target.value });
          }}
        >
          <option value="">{t('webChecks.noApp')}</option>
          {containers.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </Field>
    </>
  );
}
