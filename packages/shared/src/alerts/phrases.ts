import type { PushPayload, AlertInput } from './push.ts';
import type { AlertLevel, AlertRuleId, RuleDef } from './rules.ts';

export type AlertLang = 'es' | 'en';
type Vars = Record<string, string | number>;

// Bodies never contain IPs, error messages, note texts or paths: only app, unit or user names.
const PHRASES: Record<AlertRuleId, Record<AlertLang, string>> = {
  'power-loss': {
    es: 'Se fue la luz: el servidor funciona con batería.',
    en: 'Power is out: the server is running on battery.',
  },
  'battery-low': { es: 'Batería baja ({pct} %).', en: 'Battery is low ({pct} %).' },
  'app-down': { es: '{app} se ha parado.', en: '{app} has stopped.' },
  'web-slow': {
    es: 'La web {name} tarda más de {seconds} s en responder.',
    en: 'The website {name} takes more than {seconds} s to answer.',
  },
  'problem-new': { es: 'Problema nuevo en {app}.', en: 'New problem in {app}.' },
  'memory-high': { es: 'Memoria alta ({pct} %).', en: 'Memory is high ({pct} %).' },
  'disk-high': { es: 'Disco casi lleno ({pct} %).', en: 'Disk is almost full ({pct} %).' },
  'temp-high': { es: 'Temperatura alta ({temp} °C).', en: 'Temperature is high ({temp} °C).' },
  'gatekeeper-silent': {
    es: 'Vigía no recibe datos del servidor.',
    en: 'Vigía is not receiving data from the server.',
  },
  'panel-heavy': {
    es: 'Vigía gasta más memoria de lo normal.',
    en: 'Vigía is using more memory than usual.',
  },
  expiry: {
    es: 'Caduca pronto: {what} (en {days} días).',
    en: 'Expires soon: {what} (in {days} days).',
  },
  updates: {
    es: 'Hay actualizaciones o un reinicio pendiente.',
    en: 'There are updates or a pending restart.',
  },
  trends: {
    es: '{app} gasta {pct} % más que la semana pasada.',
    en: '{app} uses {pct} % more than last week.',
  },
  'panel-login': { es: 'Entrada al panel desde {device}.', en: 'Panel login from {device}.' },
  'login-failed': {
    es: 'Varios intentos fallidos de entrar al panel.',
    en: 'Several failed panel login attempts.',
  },
  'ssh-login': { es: 'Entrada por SSH del usuario {user}.', en: 'SSH login by user {user}.' },
  'ssh-failed': {
    es: 'Varios intentos fallidos de entrada por SSH.',
    en: 'Several failed SSH login attempts.',
  },
  'new-device': {
    es: 'Entrada desde un aparato nuevo: {device}.',
    en: 'Login from a new device: {device}.',
  },
  'tailscale-device': { es: 'Aparato nuevo en Tailscale.', en: 'New device on Tailscale.' },
  'action-done': { es: 'Acción hecha: {action} en {app}.', en: 'Action done: {action} on {app}.' },
  'backup-failed': {
    es: 'La copia de seguridad no se ha hecho bien.',
    en: 'The backup did not finish properly.',
  },
  'backup-late': {
    es: 'Hace más de {hours} horas que no hay una copia de seguridad buena.',
    en: 'There has been no good backup for more than {hours} hours.',
  },
  'restore-due': {
    es: 'Hace más de {days} días que no pruebas restaurar una copia.',
    en: 'It has been more than {days} days since you tested a restore.',
  },
  'repair-back': {
    es: 'El fallo de {app} volvió tras repararlo.',
    en: 'The {app} failure came back after the repair.',
  },
  'repair-proposed': {
    es: 'Claude propone una reparación. Entra para darle tu sí.',
    en: 'Claude proposes a repair. Open Vigía to approve it.',
  },
};

const SUFFIX: Record<AlertLang, (n: number) => string> = {
  es: (n) => ` (y ${String(n)} veces más)`,
  en: (n) => ` (and ${String(n)} more times)`,
};
const FALLBACK_APP: Record<AlertLang, string> = { es: 'el servidor', en: 'the server' };
// These phrases name the app inside a sentence, so "the server" would read wrong.
const REPAIR_FALLBACK_APP: Record<AlertLang, string> = { es: 'una app', en: 'app' };
const DOT: Record<AlertLevel, string> = { critical: '🔴', warning: '🟡', info: '🔵' };

function fill(template: string, vars: Vars): string {
  return template.replace(/\{(\w+)\}/g, (_m, key: string) => String(vars[key] ?? ''));
}

/** Writes the notification the phone will show; the caller decides lang and silenced count. */
export function renderAlert(
  input: AlertInput,
  rule: RuleDef,
  lang: AlertLang,
  silencedCount: number,
): PushPayload {
  const fallback = input.rule === 'repair-back' ? REPAIR_FALLBACK_APP[lang] : FALLBACK_APP[lang];
  const vars: Vars = { ...input.vars, app: input.app ?? fallback };
  let body = fill(PHRASES[input.rule][lang], vars);
  if (silencedCount > 0) body += SUFFIX[lang](silencedCount);
  return {
    title: `${DOT[rule.level]} Vigía`,
    body: body.slice(0, 200),
    url: input.url,
    tag: `${input.rule}:${input.subject ?? ''}`,
  };
}
