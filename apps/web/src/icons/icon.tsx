export type IconName =
  | 'info'
  | 'ok'
  | 'bad'
  | 'eye'
  | 'menu'
  | 'x'
  | 'home'
  | 'server'
  | 'box'
  | 'warn'
  | 'clock'
  | 'bell'
  | 'archive'
  | 'list'
  | 'sliders'
  | 'log-out';

/** Draws a symbol from IconsSprite. Decorative: the text next to it carries the meaning. */
export function Icon({ name, small = false }: { name: IconName; small?: boolean }) {
  return (
    <svg className={small ? 'icon icon-sm' : 'icon'} aria-hidden="true">
      <use href={`#i-${name}`} />
    </svg>
  );
}
