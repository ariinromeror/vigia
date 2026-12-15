import { DEMO_PROBLEM_IDS } from './problems.ts';
import { isoAt } from './time.ts';

export type DemoLang = 'es' | 'en';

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

const [MEMORY_ID, OOM_ID, SSH_ID] = DEMO_PROBLEM_IDS;

/** Example explanations of the three demo problems, written by hand in both languages. */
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
