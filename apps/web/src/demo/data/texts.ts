import type { DemoLang } from './lang.ts';
import { DEMO_PROBLEM_IDS } from './problem-ids.ts';

/** Every invented text a visitor can read in the demo, except log lines: those are never translated. */
export interface DemoTexts {
  problemTitle: Record<string, string>;
  muteReason: string;
  proposedRuleReason: string;
  noteBody: string;
  proposalReason: string;
  restartSummary: (app: string) => string;
  wholeServer: string;
  groups: { home: string; network: string };
}

/** Titles come in the order of DEMO_PROBLEM_IDS. */
const titles = (list: string[]): Record<string, string> =>
  Object.fromEntries(DEMO_PROBLEM_IDS.map((id, index) => [id, list[index] ?? '']));

export const DEMO_TEXTS: Record<DemoLang, DemoTexts> = {
  es: {
    problemTitle: titles([
      'Memoria alta en nube',
      'El sistema cerró sample-app por falta de memoria',
      'Entradas por SSH fallidas',
      'El blog no consigue enviar correos',
      'La base de datos de tienda-demo responde lenta',
      'Prueba de carga de sample-app: demasiadas peticiones',
      'Un servicio de red tardó en arrancar',
      'Faltan miniaturas en el blog',
      'El blog se quedó sin conexiones con su base de datos',
    ]),
    muteReason: 'Las miniaturas que faltan se rehacen solas',
    proposedRuleReason: 'Aviso normal cuando la caché está fría',
    noteBody: 'Pasó después de subir las fotos del viaje.\nReinicié nube y puse preview_concurrency_all en 2.',
    proposalReason:
      'El blog no consigue enviar correos desde hace 2 horas: perdió la conexión con el servidor de correo. Reiniciarlo la abre otra vez y no borra nada.',
    restartSummary: (app) => `Reinicio de ${app}`,
    wholeServer: 'todo el servidor',
    groups: { home: 'Casa', network: 'Red' },
  },
  en: {
    problemTitle: titles([
      'High memory in nube',
      'The system killed sample-app: out of memory',
      'Failed SSH logins',
      'The blog cannot send emails',
      'The tienda-demo database is slow',
      'Load test of sample-app: too many requests',
      'A network service was slow to start',
      'Missing thumbnails in the blog',
      'The blog ran out of database connections',
    ]),
    muteReason: 'Missing thumbnails are rebuilt on their own',
    proposedRuleReason: 'Normal notice while the cache is cold',
    noteBody: 'Happened after uploading the trip photos.\nRestarted nube and set preview_concurrency_all to 2.',
    proposalReason:
      'The blog has not been able to send emails for 2 hours: it lost its connection to the mail server. Restarting it opens it again and deletes nothing.',
    restartSummary: (app) => `Restarted ${app}`,
    wholeServer: 'the whole server',
    groups: { home: 'Home', network: 'Network' },
  },
};
