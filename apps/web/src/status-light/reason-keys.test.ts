import { expect, it } from 'vitest';
import { ReasonCode } from '@vigia/shared';
import es from '../i18n/locales/es.json';
import en from '../i18n/locales/en.json';

it.each([
  ['es', es],
  ['en', en],
])('%s has trafficLight.reason.<code> for every ReasonCode', (_name, locale) => {
  const reasons = locale.trafficLight.reason as Record<string, string>;
  const missing = ReasonCode.options.filter((code) => !reasons[code]);
  expect(missing).toEqual([]);
});
