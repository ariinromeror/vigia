/** Link preview of the public demo: what WhatsApp or LinkedIn show when its address is pasted. */
export const SHARE_IMAGE_FILE = 'share.png';

export const SHARE = {
  url: 'https://vigia.mimbri.com/',
  title: 'Vigía, un panel que cuida un servidor de casa',
  description:
    'Vigila el servidor, explica sus errores con palabras sencillas y avisa al móvil. Demo con datos inventados.',
  imageAlt: 'Un faro de noche y el nombre Vigía',
} as const;

const named = (key: string, value: string): string => `<meta name="${key}" content="${value}" />`;
const graph = (key: string, value: string): string => `<meta property="og:${key}" content="${value}" />`;

/** The meta lines, ready to go before </head>. Robots run no JavaScript, so they must be in the served page. */
export function shareTags(): string {
  return [
    named('description', SHARE.description),
    graph('type', 'website'),
    graph('site_name', 'Vigía'),
    graph('locale', 'es_ES'),
    graph('url', SHARE.url),
    graph('title', SHARE.title),
    graph('description', SHARE.description),
    graph('image', `${SHARE.url}${SHARE_IMAGE_FILE}`),
    graph('image:type', 'image/png'),
    graph('image:width', '1200'),
    graph('image:height', '630'),
    graph('image:alt', SHARE.imageAlt),
    named('twitter:card', 'summary_large_image'),
  ]
    .map((tag) => `    ${tag}`)
    .join('\n');
}
