import { iso, bytes, data, section } from './render-format.ts';
import type { MinutePoint, ReportData } from './report-types.ts';

export function whatFails(d: ReportData, nonce: string): string {
  const p = d.problem;
  return section(
    'Qué falla',
    `Problema: ${p.id}`,
    `App: ${d.app ?? 'ninguna (problema del sistema)'}`,
    `Estado: ${p.status} · Veces: ${String(p.count)} · Reabierto: ${String(p.reopenCount)} veces`,
    `Primer fallo: ${iso(p.firstSeen)} · Último fallo: ${iso(p.lastSeen)}`,
    `Título:\n${data(p.title, nonce, 300)}`,
    `Muestra:\n${data(p.sample, nonce)}`,
  );
}

function minuteLine(m: MinutePoint): string {
  const when = m.label === 'first' ? 'Primer fallo' : 'Último fallo';
  const host = m.host
    ? `servidor: CPU ${m.host.cpu.toFixed(0)} %, memoria ${bytes(m.host.mem)}, intercambio ${bytes(m.host.swap)}, disco ${bytes(m.host.disk)}${m.host.temp === null ? '' : `, ${m.host.temp.toFixed(0)} °C`}`
    : 'servidor: sin datos de ese minuto';
  const app = m.app ? `app: CPU ${m.app.cpu.toFixed(0)} %, memoria ${bytes(m.app.mem)}` : 'app: sin datos de ese minuto';
  return `- ${when} (${iso(m.minute)}): ${host}; ${app}`;
}

export const memoryAndDisk = (d: ReportData): string => section('Memoria y disco en ese momento', ...d.minutes.map(minuteLine));

export function downs(d: ReportData): string {
  if (d.app === null) return section('Reinicios y caídas', 'Problema del sistema: no hay una app que seguir.');
  const rows = d.timeline.map((t) => `- ${iso(t.at)} ${t.kind === 'app-down' ? 'caída' : 'acción'}${t.endedAt ? ` hasta ${iso(t.endedAt)}` : ''}`);
  return section('Reinicios y caídas', ...(rows.length > 0 ? rows : ['Sin caídas ni acciones en 7 días.']));
}

export function recentChanges(d: ReportData, nonce: string): string {
  const rows = d.audit.map((a) => `- ${iso(a.at)} ${a.event} (${a.result})\n${data(a.detail, nonce, 300)}`);
  return section('Cambios recientes', ...(rows.length > 0 ? rows : ['Sin cambios en 7 días.']));
}

export function appCard(d: ReportData, nonce: string): string {
  const c = d.card;
  if (!c) return section('Ficha de la app', 'Sin ficha.');
  const parts = [c.name, c.about, c.repo === null ? null : `repositorio: ${c.repo}`].filter((x): x is string => x !== null);
  return section('Ficha de la app', parts.length > 0 ? data(parts.join('\n'), nonce, 500) : 'Ficha vacía.');
}

export function explanation(d: ReportData, nonce: string): string {
  if (!d.explanation) return section('Explicación corta (Groq)', 'Sin explicación guardada.');
  return section('Explicación corta (Groq)', data(`${d.explanation.simple}\n${d.explanation.technical}`, nonce, 2000));
}

export function previousRepairs(d: ReportData, nonce: string): string {
  const rows = d.previous.map((r) => {
    const text = [r.summary, r.lastNote].filter((x): x is string => x !== null && x !== '').join('\n');
    return `- ${r.createdAt} · ${r.state}${r.failReason === null ? '' : ` (${r.failReason})`}${text === '' ? '' : `\n${data(text, nonce, 1000)}`}`;
  });
  return section('Reparaciones anteriores', ...(rows.length > 0 ? rows : ['Ninguna.']));
}

export function whatClaudeCanDo(d: ReportData, nonce: string): string {
  const appActions = d.card?.manageable === true ? 'reiniciar, parar y arrancar la app' : 'ninguna sobre la app (no se puede manejar)';
  const repo = d.card?.repo ? `La app tiene repositorio: ${data(d.card.repo, nonce, 120)}` : 'La app no tiene repositorio: no hay código que cambiar.';
  return section(
    'Qué puede hacer Claude',
    'Solo proponer, y solo de esta lista cerrada. Nada se hace sin el sí de Arin.',
    `- Sobre la app: ${appActions}.`,
    '- Del servidor: repetir la copia y liberar espacio.',
    repo,
  );
}
