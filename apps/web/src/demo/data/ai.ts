import type { DemoLang } from './lang.ts';
import { DEMO_PROBLEM_IDS } from './problems.ts';
import { isoAt } from './time.ts';

export type { DemoLang };

export interface DemoExplanation {
  simple: string;
  technical: string;
  confidence: 'low' | 'medium' | 'high';
  lang: DemoLang;
  provider: 'groq';
  model: string;
}

export interface DemoExplanationAnswer {
  status: 'ready' | 'pending' | 'no-quota' | 'off';
  explanation?: DemoExplanation;
}

export interface DemoAiSettings {
  language: DemoLang;
  summary: boolean;
  latest: { day: string; text: string; provider: string } | null;
}

export interface DemoConnection {
  provider: 'groq' | 'claude';
  last4: string;
  updatedAt: string;
}

type Texts = Record<DemoLang, { simple: string; technical: string }>;

const [MEMORY_ID, OOM_ID, SSH_ID, MAIL_ID, SHOP_ID, TEST_ID, STARTUP_ID, MUTED_ID, POOL_ID] = DEMO_PROBLEM_IDS;

/** Example explanations of the demo problems, written by hand in both languages. */
const TEXTS: Record<string, Texts> = {
  [MEMORY_ID]: {
    es: {
      simple: 'nube está preparando vistas previas de muchas fotos a la vez.',
      technical: 'Causa probable: cron.php genera vistas previas con Imagick.',
    },
    en: {
      simple: 'nube is building previews for many photos at the same time.',
      technical: 'Likely cause: cron.php builds previews with Imagick.',
    },
  },
  [OOM_ID]: {
    es: {
      simple: 'sample-app pidió más memoria de la que había y el sistema la cerró para protegerse.',
      technical: 'Causa probable: el proceso superó el límite de memoria y el kernel lo mató (OOM).',
    },
    en: {
      simple: 'sample-app asked for more memory than was free, so the system stopped it to protect itself.',
      technical: 'Likely cause: the process went over its memory limit and the kernel killed it (OOM).',
    },
  },
  [SSH_ID]: {
    es: {
      simple: 'Alguien desde fuera probó contraseñas para entrar por SSH y no lo consiguió.',
      technical: 'Causa probable: intentos de fuerza bruta contra usuarios que no existen.',
    },
    en: {
      simple: 'Someone from outside tried passwords to get in over SSH and did not get in.',
      technical: 'Likely cause: brute-force attempts against users that do not exist.',
    },
  },
  [MAIL_ID]: {
    es: {
      simple: 'El blog intentó mandar el resumen semanal por correo y el servidor de correo no le contestó.',
      technical: 'Causa probable: el servidor SMTP rechaza la conexión (puerto cerrado o clave caducada).',
    },
    en: {
      simple: 'The blog tried to send its weekly digest by email and the mail server did not answer.',
      technical: 'Likely cause: the SMTP server refuses the connection (closed port or expired password).',
    },
  },
  [SHOP_ID]: {
    es: {
      simple: 'La base de datos de tienda-demo tarda varios segundos en contestar una consulta.',
      technical: 'Causa probable: consulta sin índice sobre la tabla de pedidos.',
    },
    en: {
      simple: 'The tienda-demo database takes several seconds to answer one query.',
      technical: 'Likely cause: a query without an index on the orders table.',
    },
  },
  [TEST_ID]: {
    es: {
      simple: 'Es una prueba de carga hecha a propósito en sample-app: no es un fallo real.',
      technical: 'Causa probable: el script de prueba manda más peticiones de las que admite.',
    },
    en: {
      simple: 'This is a load test run on purpose on sample-app: it is not a real fault.',
      technical: 'Likely cause: the test script sends more requests than the app accepts.',
    },
  },
  [STARTUP_ID]: {
    es: {
      simple: 'Un servicio de red tardó en estar listo cuando el servidor se encendió. Ya funciona.',
      technical: 'Causa probable: wait-online agotó su espera antes de que la red estuviera arriba.',
    },
    en: {
      simple: 'A network service was slow to get ready when the server turned on. It works now.',
      technical: 'Likely cause: wait-online timed out before the network was up.',
    },
  },
  [MUTED_ID]: {
    es: {
      simple: 'El blog avisa de miniaturas que faltan y las vuelve a crear solo.',
      technical: 'Causa probable: la caché de miniaturas se vació y se reconstruye bajo demanda.',
    },
    en: {
      simple: 'The blog warns about missing thumbnails and rebuilds them on its own.',
      technical: 'Likely cause: the thumbnail cache was emptied and is rebuilt on demand.',
    },
  },
  [POOL_ID]: {
    es: {
      simple: 'El blog abrió más conexiones con su base de datos de las que caben y dejó de responder.',
      technical: 'Causa probable: el blog no devolvía las conexiones y llegó al límite de su usuario.',
    },
    en: {
      simple: 'The blog opened more connections to its database than fit and stopped answering.',
      technical: 'Likely cause: the blog did not give connections back and reached the limit of its user.',
    },
  },
};

export function demoExplanation(problemId: string, lang: DemoLang): DemoExplanationAnswer {
  const texts = TEXTS[problemId]?.[lang];
  if (!texts) return { status: 'off' };
  return { status: 'ready', explanation: { ...texts, confidence: 'medium', lang, provider: 'groq', model: 'example-model' } };
}

const SUMMARY: Record<DemoLang, string> = {
  es: 'Noche tranquila: un solo aviso de memoria.',
  en: 'Quiet night: a single memory warning.',
};

export const demoAiSettings = (lang: DemoLang, now: number): DemoAiSettings => ({
  language: lang,
  summary: true,
  latest: { day: isoAt(now).slice(0, 10), text: SUMMARY[lang], provider: 'groq' },
});

/** One saved Groq key, as the API shows it: only the last 4 characters. */
export const demoConnections = (now: number): DemoConnection[] => [
  { provider: 'groq', last4: '4f2a', updatedAt: isoAt(now - 5 * 86_400_000) },
];
