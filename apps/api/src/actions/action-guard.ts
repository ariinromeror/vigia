/** Containers of the panel itself and its reverse proxy can never be touched from the panel. */
export function isProtectedApp(name: string): boolean {
  const n = name.toLowerCase();
  return n.startsWith('vigia-') || n === 'caddy';
}
