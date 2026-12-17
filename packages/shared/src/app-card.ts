import { z } from 'zod';

export const APP_KINDS = ['real', 'test', 'panel'] as const;
export const AppKind = z.enum(APP_KINDS);
export type AppKind = z.infer<typeof AppKind>;

/** Docker labels that describe an app (docs/app-card.md). */
export const APP_CARD_LABELS = {
  name: 'vigia.name',
  aboutEs: 'vigia.about.es',
  aboutEn: 'vigia.about.en',
  kind: 'vigia.kind',
  group: 'vigia.group',
  repo: 'vigia.repo',
} as const;

export const CARD_LIMITS = { name: 60, about: 200, group: 40 } as const;

/** owner/name on GitHub. */
export const REPO_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_][A-Za-z0-9._-]{0,99}$/;

/** One line of free text: no control characters, so no line breaks. */
const cardText = (max: number) => z.string().min(1).max(max).regex(/^[^\p{Cc}]*$/u);
const repoText = z.string().regex(REPO_PATTERN);

export const AppCard = z.object({
  name: cardText(CARD_LIMITS.name).nullable(),
  aboutEs: cardText(CARD_LIMITS.about).nullable(),
  aboutEn: cardText(CARD_LIMITS.about).nullable(),
  kind: AppKind,
  group: cardText(CARD_LIMITS.group).nullable(),
  repo: repoText.nullable(),
});
export type AppCard = z.infer<typeof AppCard>;

export const DEFAULT_APP_CARD: AppCard = {
  name: null,
  aboutEs: null,
  aboutEn: null,
  kind: 'real',
  group: null,
  repo: null,
};

/** Reads the card from a container's labels. A missing, empty or invalid value counts as absent. */
export function appCardFromLabels(
  labels: Readonly<Record<string, string>> | null | undefined,
): AppCard {
  const read = <T>(label: string, schema: z.ZodType<T>): T | null => {
    const parsed = schema.safeParse(labels?.[label]?.trim());
    return parsed.success ? parsed.data : null;
  };
  return {
    name: read(APP_CARD_LABELS.name, cardText(CARD_LIMITS.name)),
    aboutEs: read(APP_CARD_LABELS.aboutEs, cardText(CARD_LIMITS.about)),
    aboutEn: read(APP_CARD_LABELS.aboutEn, cardText(CARD_LIMITS.about)),
    kind: read(APP_CARD_LABELS.kind, AppKind) ?? DEFAULT_APP_CARD.kind,
    group: read(APP_CARD_LABELS.group, cardText(CARD_LIMITS.group)),
    repo: read(APP_CARD_LABELS.repo, repoText),
  };
}
