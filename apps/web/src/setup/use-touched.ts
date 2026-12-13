import { useState } from 'react';

/**
 * Which fields may show their error: only after the person left them once (blur),
 * and an error goes away as soon as the field is edited again.
 */
export function useTouched<K extends string>() {
  const [shown, setShown] = useState<readonly K[]>([]);
  return {
    isShown: (field: K) => shown.includes(field),
    leave: (field: K) => {
      setShown((current) => (current.includes(field) ? current : [...current, field]));
    },
    edit: (field: K) => {
      setShown((current) => current.filter((name) => name !== field));
    },
    showAll: (fields: readonly K[]) => {
      setShown(fields);
    },
  };
}
