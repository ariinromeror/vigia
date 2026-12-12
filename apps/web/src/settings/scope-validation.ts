/** 'pickApp' when the chosen scope is no longer in the list ("Elige una app"), else null. */
export function validateScope(scope: string, options: readonly string[]): 'pickApp' | null {
  return options.includes(scope) ? null : 'pickApp';
}
